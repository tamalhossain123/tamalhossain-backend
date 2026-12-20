const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const User = require('./models/User');

const app = express();

// CORS: only Tamal's own frontends and the dashboard origin.
// Add more origins through the CORS_ORIGINS env var (comma separated).
const allowedOrigins = [
  'https://tamalhossain.netlify.app',
  'https://tamalhossain123.github.io',
  'https://tamalhossain-backend.vercel.app',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5500',
  ...(process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
];
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// MongoDB connection for serverless
let isConnected = false;
const connectDB = async (req, res, next) => {
  if (isConnected || mongoose.connection.readyState >= 1) {
    isConnected = true;
    return next();
  }
  if (!process.env.MONGO_URI) {
    console.warn('MONGO_URI missing in Environment Variables');
    return res.status(500).json({ error: 'Database configuration missing' });
  }
  try {
    const db = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = db.connections[0].readyState === 1;

    // Admin auto-create only from environment variables, never hardcoded.
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    if (adminEmail && adminPassword) {
      const adminExists = await User.findOne({ email: adminEmail });
      if (!adminExists) {
        await User.create({ email: adminEmail, password: adminPassword });
        console.log('Admin account created from environment variables');
      }
    }
    next();
  } catch (err) {
    console.error('MongoDB Connection Error:', err.message);
    res.status(500).json({ error: 'Database connection failed' });
  }
};

app.use('/api', connectDB);

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const projectRoutes = require('./routes/projects');
const statsRoutes = require('./routes/stats');

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/stats', statsRoutes);

app.get('/', (req, res) => {
  res.json({ status: 'live', message: 'Portfolio Master CMS Backend Running perfectly!' });
});

app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;

// redeploy trigger after env rotation 2026-12-21
