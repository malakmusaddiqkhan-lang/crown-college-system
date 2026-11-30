const mongoose = require('mongoose');

const staffProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    staffRole: {
      type: String,
      enum: ['teacher', 'accountant'],
      required: true,
    },
    employeeId: { type: String, required: true, unique: true, trim: true },
    fatherName: { type: String, trim: true, default: '' },
    cnic: { type: String, trim: true, default: '' },
    qualification: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: '' },
    assignedSubjects: [{ type: String }],
    assignedClasses: [{ type: String }],
    address: { type: String, trim: true, default: '' },
    joiningDate: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StaffProfile', staffProfileSchema);