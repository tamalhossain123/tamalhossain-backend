const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');
const { optimizeBase64Image } = require('../utils/imageOptimizer');

const EDITABLE_FIELDS = ['title', 'category', 'actionType', 'scrollMode', 'description', 'liveUrl'];

// GET /api/projects (public): manual order first, then newest
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find().sort({ sortOrder: 1, createdAt: -1 });
    res.status(200).json(projects);
  } catch (err) {
    console.error('Error fetching projects:', err.message);
    res.status(500).json({ error: 'Server error while fetching projects' });
  }
});

// GET /api/projects/:id (public)
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.status(200).json(project);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching project' });
  }
});

// POST /api/projects (auth): create with server-side image compression
router.post('/', protect, async (req, res) => {
  try {
    const { title, category, actionType, scrollMode, description, image, liveUrl } = req.body || {};
    if (!title || !category || !image) {
      return res.status(400).json({ error: 'Title, category, and image are required' });
    }
    const compressedImage = await optimizeBase64Image(image);
    const last = await Project.findOne().sort({ sortOrder: -1 }).select('sortOrder');
    const project = new Project({
      title: title.trim(),
      category: category.trim().toLowerCase(),
      actionType: actionType || 'url',
      scrollMode: scrollMode || 'fit',
      description: (description || '').trim(),
      image: compressedImage,
      liveUrl: (liveUrl || '').trim(),
      sortOrder: last && typeof last.sortOrder === 'number' ? last.sortOrder + 1 : 0,
    });
    const saved = await project.save();
    res.status(201).json(saved);
  } catch (err) {
    console.error('Create project error:', err.message);
    res.status(500).json({ error: 'Server error creating project' });
  }
});

// PATCH /api/projects/reorder (auth): body { order: [id, ...] }
router.patch('/reorder', protect, async (req, res) => {
  try {
    const { order } = req.body || {};
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ error: 'order array is required' });
    }
    await Promise.all(
      order.map((id, index) =>
        Project.findByIdAndUpdate(id, { sortOrder: index + 1 }).catch(() => null),
      ),
    );
    res.status(200).json({ message: 'Order updated', count: order.length });
  } catch (err) {
    console.error('Reorder error:', err.message);
    res.status(500).json({ error: 'Server error reordering projects' });
  }
});

// PUT /api/projects/:id (auth): partial edit, image replaced only when sent
router.put('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const body = req.body || {};
    EDITABLE_FIELDS.forEach((field) => {
      if (body[field] !== undefined) {
        project[field] =
          field === 'category'
            ? String(body[field]).trim().toLowerCase()
            : String(body[field]).trim();
      }
    });
    if (body.image) {
      project.image = await optimizeBase64Image(body.image);
    }
    const saved = await project.save();
    res.status(200).json(saved);
  } catch (err) {
    console.error('Update project error:', err.message);
    res.status(500).json({ error: 'Server error updating project' });
  }
});

// DELETE /api/projects/:id (auth)
router.delete('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    await project.deleteOne();
    res.status(200).json({ message: 'Project removed successfully', id: req.params.id });
  } catch (err) {
    console.error('Delete project error:', err.message);
    res.status(500).json({ error: 'Server error deleting project' });
  }
});

module.exports = router;
