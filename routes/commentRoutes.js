const express = require('express');
const { getComments, addComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/:projectId', getComments);
router.post('/:projectId', protect, addComment);
router.delete('/:id', protect, deleteComment);

module.exports = router;
