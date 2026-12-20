const jwt = require('jsonwebtoken');

// JWT secret comes from the environment only. No hardcoded fallback:
// set JWT_SECRET in Vercel project environment variables.
function getJwtSecret() {
  return process.env.JWT_SECRET || null;
}

const protect = (req, res, next) => {
  const secret = getJwtSecret();
  if (!secret) {
    return res.status(500).json({
      success: false,
      message: 'Server auth is not configured (JWT_SECRET missing)',
    });
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice(7).trim();
      if (!token || token === 'null' || token === 'undefined') {
        return res.status(401).json({
          success: false,
          message: 'No token found. Please login again.',
        });
      }
      req.user = jwt.verify(token, secret);
      return next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token. Please login again.',
      });
    }
  }
  return res.status(401).json({
    success: false,
    message: 'Not authorized, no token provided',
  });
};

module.exports = { protect, getJwtSecret };
