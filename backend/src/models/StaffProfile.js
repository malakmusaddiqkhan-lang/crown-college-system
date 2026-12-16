const mongoose = require('mongoose');

const staffProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    staffRole: {
      type: String,
      enum: ['teacher', 'accountant', 'staff_non_login'],
      required: true,
    },
    hasPortalAccount: {
      type: Boolean,
      default: true,
    },
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    employeeId: { type: String, trim: true, default: '' },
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

// Only enforce unique `user` when `user` is an actual ObjectId (ignores null / omitted for non-login staff)
staffProfileSchema.index(
  { user: 1 },
  {
    unique: true,
    partialFilterExpression: { user: { $type: 'objectId' } },
  }
);

module.exports = mongoose.model('StaffProfile', staffProfileSchema);
