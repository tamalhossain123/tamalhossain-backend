const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, getJwtSecret } = require('../middleware/auth');

const generateToken = (id) => {
  const secret = getJwtSecret();
  if (!secret) return null;
  return jwt.sign({ id }, secret, { expiresIn: '30d' });
};

// Public registration is disabled. The single admin account is created
// from ADMIN_EMAIL / ADMIN_PASSWORD environment variables on first boot.
router.post('/register', (req, res) => {
  res.status(403).json({ message: 'Registration is disabled' });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide both email and password' });
    }
    email = email.trim().toLowerCase();
    const user = await User.findOne({ email });
    if (user && (await user.matchPassword(password))) {
      const token = generateToken(user._id);
      if (!token) {
        return res.status(500).json({ message: 'Server auth is not configured (JWT_SECRET missing)' });
      }
      return res.status(200).json({
        _id: user._id,
        email: user.email,
        token,
        message: 'Login successful',
      });
    }
    return res.status(401).json({ message: 'Invalid email or password' });
  } catch (error) {
    console.error('Login Error:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
});

// POST /api/auth/change-password (auth required)
router.post('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' });
    }
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    user.password = newPassword;
    await user.save();
    return res.status(200).json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Server error changing password' });
  }
});

// GET /api/auth/me (auth required)
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('email createdAt');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Server error fetching user' });
  }
});

module.exports = router;
