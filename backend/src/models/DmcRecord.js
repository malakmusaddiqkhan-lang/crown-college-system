const mongoose = require('mongoose');

const dmcSubjectSchema = new mongoose.Schema(
  {
    subjectName: { type: String, required: true, trim: true },
    subjectCode: { type: String, trim: true, default: '' },
    theoryTotal: { type: Number, default: 100, min: 0 },
    theoryObtained: { type: Number, default: 0, min: 0 },
    practicalTotal: { type: Number, default: 0, min: 0 },
    practicalObtained: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, required: true, min: 0 },
    obtainedMarks: { type: Number, required: true, min: 0 },
    percentage: { type: Number, default: 0, min: 0 },
    grade: { type: String, trim: true, default: 'F' },
    status: { type: String, enum: ['PASS', 'FAIL'], default: 'PASS' },
  },
  { _id: false }
);

const dmcRecordSchema = new mongoose.Schema(
  {
    serialNumber: { type: String, required: true, unique: true, trim: true },
    boardPattern: { type: String, default: 'BISE Swat Pattern', trim: true },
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
    regNumber: { type: String, required: true, trim: true },
    rollNumber: { type: String, trim: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, trim: true, default: '' },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, required: true, trim: true },
    section: { type: String, trim: true, default: '' },
    sessionBatch: { type: String, trim: true, default: '' },

    examTitle: { type: String, required: true, trim: true }, // e.g., "Annual Examination 2026" / "1st Term Assessment"
    examType: {
      type: String,
      enum: ['Annual', 'Supplementary / Supply', 'Mid-Term / Term', 'Test Series'],
      default: 'Annual',
    },
    sessionYear: { type: String, trim: true, default: '' },
    issueDate: { type: String, required: true }, // YYYY-MM-DD

    subjects: {
      type: [dmcSubjectSchema],
      default: [],
    },

    totalMaxMarks: { type: Number, required: true, min: 0 },
    totalObtainedMarks: { type: Number, required: true, min: 0 },
    percentage: { type: Number, required: true, min: 0 },
    gpa: { type: Number, default: 0, min: 0 },
    overallGrade: { type: String, trim: true, default: 'F' },
    resultStatus: {
      type: String,
      enum: ['PASS', 'SUPPLY', 'FAIL'],
      default: 'PASS',
    },
    remarks: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

dmcRecordSchema.index({ studentUser: 1, examTitle: 1 });
dmcRecordSchema.index({ programOrClass: 1, examTitle: 1 });

module.exports = mongoose.model('DmcRecord', dmcRecordSchema);