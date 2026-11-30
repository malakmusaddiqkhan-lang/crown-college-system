const mongoose = require('mongoose');

const studentPerformanceRecordSchema = new mongoose.Schema(
  {
    studentProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
      required: true,
    },
    studentUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    regNumber: { type: String, trim: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, required: true, trim: true },
    section: { type: String, trim: true, default: '' },
    category: {
      type: String,
      enum: ['Homework', 'Assignment', 'Test'],
      required: true,
    },
    assessmentPart: {
      type: String,
      enum: ['Objective', 'Subjective', 'Practical', 'General'],
      default: 'Objective',
    },
    subject: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    obtainedMarks: { type: Number, required: true, min: 0 },
    totalMarks: { type: Number, required: true, min: 0.25 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
    dateRecorded: { type: String, required: true },
    remarks: { type: String, trim: true, default: '' },
    sourceRef: { type: String, trim: true, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

studentPerformanceRecordSchema.index({ studentUser: 1, category: 1, dateRecorded: -1 });

module.exports = mongoose.model('StudentPerformanceRecord', studentPerformanceRecordSchema);