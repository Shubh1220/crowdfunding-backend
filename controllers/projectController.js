const Project = require('../models/Project');

// GET /api/projects?category=Tech&search=solar&sort=trending&page=1&limit=12
const getProjects = async (req, res, next) => {
  try {
    const { category, search, sort = 'trending', page = 1, limit = 12 } = req.query;

    const filter = {};
    if (category && category !== 'All') filter.category = category;
    if (search) filter.$text = { $search: search };

    const sortMap = {
      trending: { backersCount: -1 },
      newest: { createdAt: -1 },
      ending: { deadline: 1 },
      funded: { raisedAmount: -1 },
    };

    const skip = (Number(page) - 1) * Number(limit);

    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate('creator', 'name profileImage')
        .sort(sortMap[sort] || sortMap.trending)
        .skip(skip)
        .limit(Number(limit)),
      Project.countDocuments(filter),
    ]);

    res.json({ projects, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// GET /api/projects/:id
const getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id).populate('creator', 'name profileImage bio');
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Fire-and-forget view counter — don't block the response on it.
    Project.updateOne({ _id: project._id }, { $inc: { views: 1 } }).catch(() => {});

    res.json({ project });
  } catch (err) {
    next(err);
  }
};

// POST /api/projects  (creator only)
const createProject = async (req, res, next) => {
  try {
    const { title, description, category, goalAmount, durationDays, tags, emoji, milestones, rewards } = req.body;

    if (!title || !description || !category || !goalAmount) {
      return res.status(400).json({ message: 'title, description, category and goalAmount are required' });
    }

    const deadline = new Date();
    deadline.setDate(deadline.getDate() + (Number(durationDays) || 30));

    // Default milestone schedule if the creator didn't define one
    const defaultMilestones = [
      { label: 'Launch', percentage: 25 },
      { label: 'Beta', percentage: 50 },
      { label: 'Production', percentage: 75 },
      { label: 'Delivery', percentage: 100 },
    ];

    const project = await Project.create({
      title,
      description,
      category,
      goalAmount,
      deadline,
      emoji: emoji || '🚀',
      image: req.file ? req.file.path : req.body.image || '',
      tags: Array.isArray(tags) ? tags : typeof tags === 'string' ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      milestones: Array.isArray(milestones) && milestones.length ? milestones : defaultMilestones,
      rewards: Array.isArray(rewards) ? rewards : [],
      creator: req.user._id,
    });

    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
};

// PUT /api/projects/:id  (owner only)
const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (String(project.creator) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the project creator can edit this project' });
    }

    const editable = ['title', 'description', 'category', 'tags', 'emoji', 'rewards'];
    editable.forEach((field) => {
      if (req.body[field] !== undefined) project[field] = req.body[field];
    });
    if (req.file) project.image = req.file.path;

    await project.save();
    res.json({ project });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/projects/:id  (owner only)
const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (String(project.creator) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the project creator can delete this project' });
    }
    await project.deleteOne();
    res.json({ message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
};

// GET /api/projects/mine  (creator's own projects, for dashboard)
const getMyProjects = async (req, res, next) => {
  try {
    const projects = await Project.find({ creator: req.user._id }).sort({ createdAt: -1 });
    res.json({ projects });
  } catch (err) {
    next(err);
  }
};

module.exports = { getProjects, getProject, createProject, updateProject, deleteProject, getMyProjects };
