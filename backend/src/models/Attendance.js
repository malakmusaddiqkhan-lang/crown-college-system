const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['student', 'teacher', 'accountant'],
      required: true,
    },
    // Identifier used for barcode scanning: regNumber for students, employeeId for staff
    identifierCode: {
      type: String,
      required: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    wing: {
      type: String,
      default: '',
      trim: true,
    },
    programOrClass: {
      type: String,
      default: '',
      trim: true,
    },
    section: {
      type: String,
      default: '',
      trim: true,
    },
    // Normalized YYYY-MM-DD date string for fast daily lookup & unique per-day record
    attendanceDate: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Leave'],
      default: 'Present',
    },
    source: {
      type: String,
      enum: ['Barcode', 'Manual', 'Teacher-Portal'],
      required: true,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    markedByName: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

// One attendance record per person per day so barcode scan + manual/teacher update stays clean
attendanceSchema.index({ userId: 1, attendanceDate: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);