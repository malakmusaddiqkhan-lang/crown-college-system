const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listNotifications,
  createNotification,
  deleteNotification,
} = require('../controllers/notificationController');

router.get('/', protect, listNotifications);
router.post('/', protect, authorizeRoles('admin'), createNotification);
router.delete('/:id', protect, authorizeRoles('admin'), deleteNotification);

module.exports = router;