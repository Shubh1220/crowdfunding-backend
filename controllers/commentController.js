const Comment = require('../models/Comment');
const Project = require('../models/Project');

// GET /api/comments/:projectId
const getComments = async (req, res, next) => {
  try {
    const comments = await Comment.find({ project: req.params.projectId })
      .populate('user', 'name profileImage')
      .sort({ createdAt: -1 });
    res.json({ comments });
  } catch (err) {
    next(err);
  }
};

// POST /api/comments/:projectId  { text }
const addComment = async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ message: 'Comment text is required' });

    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const comment = await Comment.create({
      project: req.params.projectId,
      user: req.user._id,
      text: text.trim(),
    });
    await comment.populate('user', 'name profileImage');

    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/comments/:id  (comment author or admin)
const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    if (String(comment.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }
    await comment.deleteOne();
    res.json({ message: 'Comment deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getComments, addComment, deleteComment };
