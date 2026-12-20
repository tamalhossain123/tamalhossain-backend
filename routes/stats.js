const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');

// GET /api/stats (auth): dashboard summary without shipping every image
router.get('/', protect, async (req, res) => {
  try {
    const projects = await Project.find().select('title category image createdAt');
    const categoryCounts = {};
    let totalImageBytes = 0;
    projects.forEach((p) => {
      const cat = (p.category || 'uncategorized').toLowerCase();
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      if (p.image && p.image.startsWith('data:')) {
        const base64 = p.image.split(',')[1] || '';
        totalImageBytes += Math.floor((base64.length * 3) / 4);
      }
    });
    const latest = projects
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    res.status(200).json({
      totalProjects: projects.length,
      categoryCounts,
      totalImageBytes,
      latestProject: latest
        ? { title: latest.title, createdAt: latest.createdAt }
        : null,
    });
  } catch (err) {
    console.error('Stats error:', err.message);
    res.status(500).json({ error: 'Server error fetching stats' });
  }
});

module.exports = router;
