const mongoose = require('mongoose');

const homeworkSubmissionSchema = new mongoose.Schema(
  {
    academicItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicItem',
      required: true,
      index: true,
    },
    studentUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
      default: null,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    regNumber: {
      type: String,
      trim: true,
      default: '',
    },
    programOrClass: {
      type: String,
      trim: true,
      default: '',
    },
    section: {
      type: String,
      trim: true,
      default: '',
    },
    subject: {
      type: String,
      trim: true,
      default: '',
    },
    assignmentTitle: {
      type: String,
      trim: true,
      default: '',
    },
    submissionText: {
      type: String,
      trim: true,
      default: '',
      maxlength: 3000,
    },
    linkUrl: {
      type: String,
      trim: true,
      default: '',
    },
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Submitted', 'Reviewed'],
      default: 'Submitted',
    },
    teacherFeedback: {
      type: String,
      trim: true,
      default: '',
    },
    marksAwarded: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

homeworkSubmissionSchema.index({ academicItem: 1, studentUser: 1 }, { unique: true });

module.exports = mongoose.model('HomeworkSubmission', homeworkSubmissionSchema);