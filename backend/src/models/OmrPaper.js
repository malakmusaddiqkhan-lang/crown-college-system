const mongoose = require('mongoose');

const answerKeyItemSchema = new mongoose.Schema(
  {
    questionNumber: { type: Number, required: true },
    questionText: { type: String, trim: true, default: '' },
    optionA: { type: String, trim: true, default: 'Option A' },
    optionB: { type: String, trim: true, default: 'Option B' },
    optionC: { type: String, trim: true, default: 'Option C' },
    optionD: { type: String, trim: true, default: 'Option D' },
    correctOption: {
      type: String,
      enum: ['A', 'B', 'C', 'D'],
      default: 'A',
    },
  },
  { _id: false }
);

const studentAnswerSchema = new mongoose.Schema(
  {
    questionNumber: { type: Number, required: true },
    selectedOption: {
      type: String,
      enum: ['A', 'B', 'C', 'D', ''],
      default: '',
    },
  },
  { _id: false }
);

const omrSubmissionSchema = new mongoose.Schema(
  {
    studentProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
    },
    studentUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    regNumber: { type: String, trim: true, default: '' },
    rollNumber: { type: String, trim: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    programOrClass: { type: String, trim: true, default: '' },
    uploadedPaperUrl: { type: String, default: '' },
    uploadedPaperName: { type: String, trim: true, default: '' },
    gradingMode: {
      type: String,
      enum: ['direct_subject_objective', 'performance_review'],
      default: 'direct_subject_objective',
    },
    savedToPerformance: { type: Boolean, default: false },
    answers: { type: [studentAnswerSchema], default: [] },
    correctCount: { type: Number, default: 0 },
    wrongCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
    checkedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const omrPaperSchema = new mongoose.Schema(
  {
    paperCode: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, required: true, trim: true },
    sessionYear: { type: String, trim: true, default: '' },
    totalQuestions: { type: Number, required: true, min: 5, max: 150 },
    marksPerQuestion: { type: Number, default: 1, min: 0.25 },
    wrongDeduction: { type: Number, default: 0, min: 0 },
    answerKey: { type: [answerKeyItemSchema], default: [] },
    submissions: { type: [omrSubmissionSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('OmrPaper', omrPaperSchema);