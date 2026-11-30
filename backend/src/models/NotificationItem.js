const mongoose = require('mongoose');

const notificationItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Sports Day', 'Academic Notice', 'Exam / Result', 'Fee / Accounts', 'Event / Holiday', 'General'],
      default: 'General',
    },
    targetAudience: {
      type: String,
      enum: ['All', 'Students', 'Teachers', 'Accountants'],
      default: 'All',
    },
    eventDate: { type: String, trim: true, default: '' },
    message: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, trim: true, default: 'Admin' },
  },
  { timestamps: true }
);

notificationItemSchema.index({ targetAudience: 1, createdAt: -1 });

module.exports = mongoose.model('NotificationItem', notificationItemSchema);