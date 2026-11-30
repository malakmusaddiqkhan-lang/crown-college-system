const mongoose = require('mongoose');

const academicItemSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['diary', 'homework', 'class_schedule', 'test_schedule'],
      required: true,
      index: true,
    },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, required: true, trim: true, index: true },
    section: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    // Used for homework due date, test date, or timetable day/time
    targetDate: { type: String, trim: true, default: '' },
    scheduleDay: { type: String, trim: true, default: '' },
    scheduleTime: { type: String, trim: true, default: '' },
    totalMarks: { type: Number, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByName: { type: String, trim: true, default: '' },
    createdByRole: { type: String, trim: true, default: 'teacher' },
  },
  { timestamps: true }
);

academicItemSchema.index({ programOrClass: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model('AcademicItem', academicItemSchema);