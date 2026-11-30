const NotificationItem = require('../models/NotificationItem');

const ROLE_TO_AUDIENCE = {
  student: 'Students',
  teacher: 'Teachers',
  accountant: 'Accountants',
};

// GET /api/notifications
exports.listNotifications = async (req, res) => {
  try {
    const role = req.user?.role;
    const filter = {};

    if (role && ROLE_TO_AUDIENCE[role]) {
      filter.targetAudience = { $in: ['All', ROLE_TO_AUDIENCE[role]] };
    } else if (req.query.audience && ['All', 'Students', 'Teachers', 'Accountants'].includes(req.query.audience)) {
      if (req.query.audience !== 'All') {
        filter.targetAudience = { $in: ['All', req.query.audience] };
      }
    }

    const notifications = await NotificationItem.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      notifications,
    });
  } catch (err) {
    console.error('List notifications error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load notifications.' });
  }
};

// POST /api/notifications (Admin only)
exports.createNotification = async (req, res) => {
  try {
    const {
      title,
      category = 'General',
      targetAudience = 'All',
      eventDate = '',
      message,
    } = req.body;

    if (!title || !String(title).trim() || !message || !String(message).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Notification title and details are required.',
      });
    }

    const validAudience = ['All', 'Students', 'Teachers', 'Accountants'].includes(targetAudience)
      ? targetAudience
      : 'All';

    const item = await NotificationItem.create({
      title: String(title).trim(),
      category,
      targetAudience: validAudience,
      eventDate: String(eventDate || '').trim(),
      message: String(message).trim(),
      createdBy: req.user._id,
      createdByName: req.user.fullName || 'Admin',
    });

    return res.status(201).json({
      success: true,
      message: `Notification published for ${validAudience}.`,
      notification: item,
    });
  } catch (err) {
    console.error('Create notification error:', err);
    return res.status(500).json({ success: false, message: 'Failed to publish notification.' });
  }
};

// DELETE /api/notifications/:id (Admin only)
exports.deleteNotification = async (req, res) => {
  try {
    const deleted = await NotificationItem.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.status(200).json({ success: true, message: 'Notification removed.' });
  } catch (err) {
    console.error('Delete notification error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};