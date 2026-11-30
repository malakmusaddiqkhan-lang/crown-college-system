const CertificateRecord = require('../models/CertificateRecord');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');

// GET /api/certificates
exports.listCertificates = async (req, res) => {
  try {
    const [certificates, profiles, teachers] = await Promise.all([
      CertificateRecord.find({}).sort({ createdAt: -1 }).limit(150).lean(),
      StudentProfile.find({})
        .populate('user', 'fullName username')
        .sort({ studentName: 1 })
        .lean(),
      User.find({ role: 'teacher' }).select('_id fullName username').sort({ fullName: 1 }).lean(),
    ]);

    const students = profiles
      .filter((p) => p.user)
      .map((p) => ({
        id: String(p._id),
        fullName: p.studentName || p.user.fullName,
        fatherOrGuardian: p.fatherName || p.guardianName || '',
        regNumber: p.officeUse?.regNumber || p.regNumber || '',
        programOrClass: p.programOrClass || '',
        wing: p.wing || '',
      }));

    const teacherList = teachers.map((t) => ({
      id: String(t._id),
      fullName: t.fullName,
      regNumber: t.username || '',
      programOrClass: 'Faculty',
      wing: 'Academic Wing',
    }));

    return res.status(200).json({
      success: true,
      certificates,
      students,
      teachers: teacherList,
    });
  } catch (err) {
    console.error('List certificates error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load certificates.' });
  }
};

// POST /api/certificates
exports.createCertificate = async (req, res) => {
  try {
    const {
      certificateType,
      recipientRole = 'Student',
      recipientName,
      parentOrGuardianName = '',
      regNumberOrId = '',
      programOrDepartment = '',
      wing = '',
      eventOrHighlight = '',
      conductOrRemarks = '',
      issueDate,
    } = req.body;

    if (!certificateType || !recipientName || !String(recipientName).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Certificate type and recipient name are required.',
      });
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const certNumber = `CCS-CERT-${new Date().getFullYear()}-${randomSuffix}`;

    const record = await CertificateRecord.create({
      certNumber,
      certificateType,
      recipientRole: recipientRole === 'Teacher' ? 'Teacher' : 'Student',
      recipientName: String(recipientName).trim(),
      parentOrGuardianName: String(parentOrGuardianName || '').trim(),
      regNumberOrId: String(regNumberOrId || '').trim(),
      programOrDepartment: String(programOrDepartment || '').trim(),
      wing: String(wing || '').trim(),
      eventOrHighlight: String(eventOrHighlight || '').trim(),
      conductOrRemarks: String(conductOrRemarks || '').trim(),
      issueDate:
        issueDate && String(issueDate).trim()
          ? String(issueDate).trim()
          : new Date().toISOString().slice(0, 10),
      issuedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `${certificateType} (${record.certNumber}) issued for ${record.recipientName}.`,
      certificate: record,
    });
  } catch (err) {
    console.error('Create certificate error:', err);
    return res.status(500).json({ success: false, message: 'Failed to issue certificate.' });
  }
};

// DELETE /api/certificates/:id
exports.deleteCertificate = async (req, res) => {
  try {
    const deleted = await CertificateRecord.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Certificate not found.' });
    }
    return res.status(200).json({ success: true, message: 'Certificate record deleted.' });
  } catch (err) {
    console.error('Delete certificate error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete certificate.' });
  }
};