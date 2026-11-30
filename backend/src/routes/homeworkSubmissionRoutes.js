const express = require('express');
const {
  submitHomework,
  getHomeworkSubmissions,
  reviewHomeworkSubmission,
} = require('../controllers/homeworkSubmissionController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getHomeworkSubmissions);
router.post('/', authorizeRoles('student'), submitHomework);
router.patch('/:id/review', authorizeRoles('teacher', 'admin'), reviewHomeworkSubmission);

module.exports = router;