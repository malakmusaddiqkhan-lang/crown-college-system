const mongoose = require('mongoose');

const salaryRecordSchema = new mongoose.Schema(
  {
    staffUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    staffProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffProfile',
    },
    employeeId: { type: String, required: true, trim: true },
    staffName: { type: String, required: true, trim: true },
    staffRole: { type: String, trim: true, default: 'teacher' }, // teacher, accountant, etc.
    designation: { type: String, trim: true, default: '' },
    payPeriod: { type: String, required: true, trim: true }, // YYYY-MM, e.g. "2026-11"

    baseSalary: { type: Number, required: true, min: 0, default: 0 },
    allowances: { type: Number, min: 0, default: 0 },
    deductions: { type: Number, min: 0, default: 0 }, // absences, advance recovery, etc.
    netSalary: { type: Number, required: true, min: 0, default: 0 },
    paidAmount: { type: Number, min: 0, default: 0 },
    balanceDue: { type: Number, min: 0, default: 0 },

    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Paid'],
      default: 'Pending',
    },
    paymentDate: { type: String, default: '' }, // YYYY-MM-DD when paid
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'JazzCash/Easypaisa', 'Cheque'],
      default: 'Cash',
    },
    remarks: { type: String, trim: true, default: '' },

    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

salaryRecordSchema.index({ staffUser: 1, payPeriod: 1 }, { unique: true });

module.exports = mongoose.model('SalaryRecord', salaryRecordSchema);