const express = require('express');
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  getMyProjects,
} = require('../controllers/projectController');
const { getRecommended } = require('../controllers/recommendationController');
const { protect, requireRole, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', getProjects);
router.get('/mine', protect, requireRole('creator', 'admin'), getMyProjects);
router.get('/recommended', optionalAuth, getRecommended);
router.get('/:id', getProject);

router.post('/', protect, requireRole('creator', 'admin'), upload.single('image'), createProject);
router.put('/:id', protect, upload.single('image'), updateProject);
router.delete('/:id', protect, deleteProject);

module.exports = router;
