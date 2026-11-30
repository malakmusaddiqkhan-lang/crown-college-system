const mongoose = require('mongoose');

const gatePassSchema = new mongoose.Schema(
  {
    passNumber: { type: String, required: true, unique: true, trim: true },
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
    regNumber: { type: String, trim: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, trim: true, default: '' },
    wing: { type: String, trim: true, default: '' },
    programOrClass: { type: String, trim: true, default: '' },
    section: { type: String, trim: true, default: '' },
    guardianName: { type: String, trim: true, default: '' },
    guardianPhone: { type: String, trim: true, default: '' },

    leaveType: {
      type: String,
      enum: ['Short Leave', 'Full Day Leave', 'Medical / Emergency'],
      default: 'Short Leave',
    },
    reason: { type: String, trim: true, default: '' },

    // Person picking up / accompanying student
    pickupPersonName: { type: String, required: true, trim: true },
    pickupPersonCnic: { type: String, required: true, trim: true },
    pickupRelation: { type: String, required: true, trim: true },

    // Automatic check-out detection
    checkOutTime: { type: Date, required: true, default: Date.now },
    checkOutFormatted: { type: String, required: true },
    dateStr: { type: String, required: true },

    // Optional return tracking
    returnedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['Checked Out', 'Returned'],
      default: 'Checked Out',
    },

    // WhatsApp report payload
    whatsappPhoneNormalized: { type: String, default: '' },
    whatsappMessage: { type: String, default: '' },
    whatsappUrl: { type: String, default: '' },
    whatsappDispatchedAt: { type: Date, default: null },

    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

gatePassSchema.index({ studentUser: 1, createdAt: -1 });

module.exports = mongoose.model('GatePass', gatePassSchema);