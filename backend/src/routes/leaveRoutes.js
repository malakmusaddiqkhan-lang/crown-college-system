const express = require('express');
const {
  createLeaveRequest,
  getLeaveRequests,
  updateLeaveStatus,
  deleteLeaveRequest,
} = require('../controllers/leaveController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getLeaveRequests);
router.post('/', authorizeRoles('student'), createLeaveRequest);
router.patch('/:id/status', authorizeRoles('admin', 'teacher'), updateLeaveStatus);
router.delete('/:id', deleteLeaveRequest);

module.exports = router;