const mongoose = require('mongoose');

const feeLineItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'Tuition',
        'Admission',
        'Registration/Prospectus',
        'Security',
        'Lab/Computer',
        'Exam',
        'Transport',
        'Stationery/Books',
        'Other',
      ],
      default: 'Tuition',
    },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const paymentEntrySchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'JazzCash/Easypaisa', 'Cheque'],
      default: 'Cash',
    },
    receiptNumber: { type: String, trim: true, default: '' },
    referenceNote: { type: String, trim: true, default: '' },
    paidOn: { type: String, required: true }, // YYYY-MM-DD
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

const feeChallanSchema = new mongoose.Schema(
  {
    challanNumber: { type: String, required: true, unique: true, trim: true },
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
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, trim: true, default: '' },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, required: true, trim: true },
    section: { type: String, trim: true, default: '' },
    sessionBatch: { type: String, trim: true, default: '' },

    // Swat school/college billing models
    billingPlan: {
      type: String,
      enum: ['Monthly', 'Installment', 'Annual', 'Admission'],
      default: 'Monthly',
    },
    billingPeriod: { type: String, required: true, trim: true }, // e.g., "2026-11", "Term 1 - Inst 1", "2026-2027", "Admission 2026"
    installmentLabel: { type: String, trim: true, default: '' }, // e.g., "Installment 1 of 3"
    issueDate: { type: String, required: true }, // YYYY-MM-DD
    dueDate: { type: String, required: true }, // YYYY-MM-DD

    lineItems: {
      type: [feeLineItemSchema],
      default: [],
    },
    previousArrears: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    discountReason: { type: String, trim: true, default: '' },

    grossAmount: { type: Number, required: true, min: 0 }, // lineItems sum + previousArrears
    netPayable: { type: Number, required: true, min: 0 }, // max(0, grossAmount - discountAmount)
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, min: 0 },

    status: {
      type: String,
      enum: ['Unpaid', 'Partial', 'Paid', 'Overdue'],
      default: 'Unpaid',
    },
    remarks: { type: String, trim: true, default: '' },
    payments: { type: [paymentEntrySchema], default: [] },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

feeChallanSchema.index({ programOrClass: 1, billingPeriod: 1 });
feeChallanSchema.index({ studentUser: 1, status: 1 });

module.exports = mongoose.model('FeeChallan', feeChallanSchema);