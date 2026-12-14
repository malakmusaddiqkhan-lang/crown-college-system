const mongoose = require('mongoose');

const EXPENSE_CATEGORIES = [
  'Utilities & Electricity',
  'Campus Maintenance & Repairs',
  'Lab, Library & Academic Supplies',
  'Stationery, Janitorial & Hygiene',
  'Transport & Fleet',
  'Daily routine',
  'RENT',
  'Guest',
  'Marketing, Events & Miscellaneous',
];

const expenseRecordSchema = new mongoose.Schema(
  {
    voucherNumber: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    vendorOrPayee: { type: String, trim: true, default: '' },
    amount: { type: Number, required: true, min: 0 },
    expenseDate: { type: String, required: true }, // YYYY-MM-DD
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'JazzCash/Easypaisa', 'Cheque'],
      default: 'Cash',
    },
    receiptRef: { type: String, trim: true, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

expenseRecordSchema.index({ expenseDate: -1, category: 1 });

module.exports = mongoose.model('ExpenseRecord', expenseRecordSchema);
module.exports.EXPENSE_CATEGORIES = EXPENSE_CATEGORIES;