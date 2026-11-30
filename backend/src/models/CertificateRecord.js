const mongoose = require('mongoose');

const certificateRecordSchema = new mongoose.Schema(
  {
    certNumber: { type: String, required: true, unique: true, trim: true },
    certificateType: {
      type: String,
      enum: [
        'Character Certificate',
        'Sports Certificate',
        'Student of the Year',
        'Teacher of the Year',
        'Merit / Achievement Certificate',
      ],
      required: true,
    },
    recipientRole: {
      type: String,
      enum: ['Student', 'Teacher'],
      default: 'Student',
    },
    recipientName: { type: String, required: true, trim: true },
    parentOrGuardianName: { type: String, trim: true, default: '' },
    regNumberOrId: { type: String, trim: true, default: '' },
    programOrDepartment: { type: String, trim: true, default: '' },
    wing: { type: String, trim: true, default: '' },
    eventOrHighlight: { type: String, trim: true, default: '' },
    conductOrRemarks: { type: String, trim: true, default: '' },
    issueDate: { type: String, required: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CertificateRecord', certificateRecordSchema);