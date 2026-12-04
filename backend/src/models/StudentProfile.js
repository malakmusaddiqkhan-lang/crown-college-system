const mongoose = require('mongoose');
const { ACADEMIC_WINGS } = require('../constants/academics');

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, required: true, trim: true },
    dob: { type: String, required: true },
    gender: { type: String, enum: ['Male', 'Female'], required: true },
    address: { type: String, required: true, trim: true },
    permanentAddress: { type: String, required: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    wing: {
      type: String,
      enum: Object.values(ACADEMIC_WINGS),
      required: true,
    },
    programOrClass: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true },
    sessionBatch: { type: String, required: true, trim: true },
    photoUrl: { type: String, default: '' },
    guardian: {
      name: { type: String, required: true, trim: true },
      fatherName: { type: String, trim: true, default: '' },
      relation: { type: String, required: true, trim: true },
      contactNumber: { type: String, required: true, trim: true },
      gender: { type: String, enum: ['Male', 'Female'], default: 'Male' },
      cnic: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      occupation: { type: String, trim: true, default: '' },
    },
    previousAcademics: {
      boardOrSchool: { type: String, trim: true, default: '' },
      passingYear: { type: String, trim: true, default: '' },
      rollNumber: { type: String, trim: true, default: '' },
      obtainedMarks: { type: String, trim: true, default: '' },
      totalMarks: { type: String, trim: true, default: '' },
    },
    officeUse: {
      regNumber: { type: String, required: true, unique: true, trim: true },
      fileNumber: { type: String, trim: true, default: 'N/A' },
      certificateNumber: { type: String, trim: true, default: 'N/A' },
      admissionDate: { type: String, required: true },
    },
  },
  { timestamps: true }
);

// Indexes for fast filtering, searching, and sorting
studentProfileSchema.index({ wing: 1, createdAt: -1 });
studentProfileSchema.index({ createdAt: -1 });
studentProfileSchema.index({ programOrClass: 1 });
studentProfileSchema.index({ studentName: 1 });
studentProfileSchema.index({ fatherName: 1 });

module.exports = mongoose.model('StudentProfile', studentProfileSchema);