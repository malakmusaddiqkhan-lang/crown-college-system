const GatePass = require('../models/GatePass');
const StudentProfile = require('../models/StudentProfile');
const StudentPerformanceRecord = require('../models/StudentPerformanceRecord');
const OmrPaper = require('../models/OmrPaper');
const COLLEGE_INFO = require('../constants/collegeInfo');

function normalizePkPhone(rawPhone = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

function formatPktDateTime(dateObj = new Date()) {
  const d = new Date(dateObj);
  const timeStr = d.toLocaleTimeString('en-PK', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const dateStr = d.toLocaleDateString('en-CA', {
    timeZone: 'Asia/Karachi',
  });
  return { timeStr, dateStr };
}

async function buildStudentPerformanceSummary(studentUserId) {
  const [records, papers] = await Promise.all([
    StudentPerformanceRecord.find({ studentUser: studentUserId })
      .sort({ dateRecorded: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    OmrPaper.find({ 'submissions.studentUser': studentUserId })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const lines = [];

  for (const r of records) {
    lines.push(
      `• [${r.category} - ${r.subject}] ${r.title}: ${r.obtainedMarks}/${r.totalMarks} (${r.percentage}%, Grade ${r.grade}) [${r.dateRecorded}]`
    );
  }

  for (const p of papers) {
    const sub = (p.submissions || []).find(
      (s) => String(s.studentUser) === String(studentUserId)
    );
    if (sub) {
      const marker = `${p.paperCode}-OMR`;
      const alreadyIncluded = records.some((r) => r.sourceRef === marker);
      if (!alreadyIncluded) {
        lines.push(
          `• [OMR Test - ${p.subject}] ${p.title}: ${sub.score}/${sub.maxScore} (${sub.percentage}%, Grade ${sub.grade})`
        );
      }
    }
  }

  if (lines.length === 0) {
    return 'No homework, assignment, or test performance records logged yet.';
  }

  return lines.slice(0, 8).join('\n');
}

function buildGuardianWhatsAppMessage({ pass, studentProfile, performanceSummary }) {
  const guardianLabel =
    studentProfile?.guardianName || studentProfile?.fatherName || 'Parent / Guardian';
  const phoneDisplay =
    studentProfile?.guardianPhone || studentProfile?.phone || studentProfile?.contactNumber || '—';

  return [
    `*${COLLEGE_INFO.name || 'CROWN COLLEGE OF SCIENCES'}*`,
    `📍 ${COLLEGE_INFO.address || 'Main GT Road, Rahimabad, Mingora, Swat'}`,
    ``,
    `🚪 *GATE PASS & LEAVE ALERT*`,
    `Pass #: *${pass.passNumber}*`,
    `Dear *${guardianLabel}* (${phoneDisplay}),`,
    `Student *${pass.studentName}* (Reg #: *${pass.regNumber || '—'}*, Class: *${pass.programOrClass || '—'}*) has checked out on *${pass.leaveType}*.`,
    ``,
    `👤 *Picked Up By:* ${pass.pickupPersonName}`,
    `🪪 *CNIC:* ${pass.pickupPersonCnic}`,
    `🤝 *Relation:* ${pass.pickupRelation}`,
    `🕒 *Check-Out Time:* ${pass.checkOutFormatted} (${pass.dateStr})`,
    pass.reason ? `📝 *Reason:* ${pass.reason}` : null,
    ``,
    `📊 *STUDENT PERFORMANCE REVIEW REPORT*`,
    performanceSummary,
  ]
    .filter((line) => line !== null)
    .join('\n');
}

// GET /api/gate-passes
exports.listGatePasses = async (req, res) => {
  try {
    const [passes, profiles] = await Promise.all([
      GatePass.find({}).sort({ createdAt: -1 }).limit(100).lean(),
      StudentProfile.find({})
        .populate('user', 'fullName username email')
        .sort({ studentName: 1 })
        .lean(),
    ]);

    const students = profiles
      .filter((p) => p.user)
      .map((p) => ({
        studentProfileId: p._id,
        studentUserId: p.user._id,
        username: p.user.username || '',
        fullName: p.studentName || p.user.fullName,
        fatherName: p.fatherName || '',
        regNumber: p.officeUse?.regNumber || p.regNumber || '',
        rollNumber: p.previousAcademics?.rollNumber || '',
        wing: p.wing || '',
        programOrClass: p.programOrClass || '',
        section: p.section || '',
        guardianName: p.guardianName || p.fatherName || '',
        guardianPhone:
          p.guardianPhone || p.guardianContact || p.phone || p.contactNumber || '',
        address: p.address || '',
        status: p.status || 'Active',
      }));

    return res.status(200).json({ success: true, passes, students });
  } catch (err) {
    console.error('List gate passes error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load gate passes.' });
  }
};

// POST /api/gate-passes
exports.createGatePass = async (req, res) => {
  try {
    const {
      studentUserId,
      leaveType = 'Short Leave',
      reason = '',
      pickupPersonName,
      pickupPersonCnic,
      pickupRelation,
    } = req.body;

    if (!studentUserId) {
      return res.status(400).json({ success: false, message: 'Please select a student.' });
    }
    if (!pickupPersonName || !String(pickupPersonName).trim()) {
      return res
        .status(400)
        .json({ success: false, message: 'Person name is required.' });
    }
    if (!pickupPersonCnic || !String(pickupPersonCnic).trim()) {
      return res
        .status(400)
        .json({ success: false, message: 'Person CNIC number is required.' });
    }
    if (!pickupRelation || !String(pickupRelation).trim()) {
      return res
        .status(400)
        .json({ success: false, message: 'Relation with student is required.' });
    }

    const sp = await StudentProfile.findOne({ user: studentUserId })
      .populate('user', 'fullName username')
      .lean();
    if (!sp || !sp.user) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const now = new Date();
    const { timeStr, dateStr } = formatPktDateTime(now);
    const totalCount = await GatePass.countDocuments();
    const passNumber = `CCS-GP-${String(totalCount + 1).padStart(4, '0')}`;

    const studentName = sp.studentName || sp.user.fullName;
    const regNumber = sp.officeUse?.regNumber || sp.regNumber || '';
    const guardianName = sp.guardianName || sp.fatherName || '';
    const guardianPhone =
      sp.guardianPhone || sp.guardianContact || sp.phone || sp.contactNumber || '';

    const performanceSummary = await buildStudentPerformanceSummary(sp.user._id);

    const draftPass = {
      passNumber,
      studentName,
      regNumber,
      programOrClass: sp.programOrClass || '',
      leaveType: ['Short Leave', 'Full Day Leave', 'Medical / Emergency'].includes(leaveType)
        ? leaveType
        : 'Short Leave',
      reason: String(reason || '').trim(),
      pickupPersonName: String(pickupPersonName).trim(),
      pickupPersonCnic: String(pickupPersonCnic).trim(),
      pickupRelation: String(pickupRelation).trim(),
      checkOutFormatted: timeStr,
      dateStr,
    };

    const whatsappMessage = buildGuardianWhatsAppMessage({
      pass: draftPass,
      studentProfile: { ...sp, guardianName, guardianPhone },
      performanceSummary,
    });

    const normalizedPhone = normalizePkPhone(guardianPhone);
    const whatsappUrl = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

    const created = await GatePass.create({
      passNumber,
      studentProfile: sp._id,
      studentUser: sp.user._id,
      regNumber,
      studentName,
      fatherName: sp.fatherName || '',
      wing: sp.wing || '',
      programOrClass: sp.programOrClass || '',
      section: sp.section || '',
      guardianName,
      guardianPhone,
      leaveType: draftPass.leaveType,
      reason: draftPass.reason,
      pickupPersonName: draftPass.pickupPersonName,
      pickupPersonCnic: draftPass.pickupPersonCnic,
      pickupRelation: draftPass.pickupRelation,
      checkOutTime: now,
      checkOutFormatted: timeStr,
      dateStr,
      status: 'Checked Out',
      whatsappPhoneNormalized: normalizedPhone,
      whatsappMessage,
      whatsappUrl,
      whatsappDispatchedAt: now,
      issuedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `Gate Pass ${created.passNumber} issued at ${timeStr}. Guardian WhatsApp report ready.`,
      gatePass: created,
    });
  } catch (err) {
    console.error('Create gate pass error:', err);
    return res.status(500).json({ success: false, message: 'Failed to issue gate pass.' });
  }
};

// PATCH /api/gate-passes/:id/return
exports.markReturned = async (req, res) => {
  try {
    const pass = await GatePass.findById(req.params.id);
    if (!pass) {
      return res.status(404).json({ success: false, message: 'Gate pass not found.' });
    }
    pass.returnedAt = new Date();
    pass.status = 'Returned';
    await pass.save();
    return res.status(200).json({
      success: true,
      message: `Student ${pass.studentName} marked as returned.`,
      gatePass: pass,
    });
  } catch (err) {
    console.error('Mark returned error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update return status.' });
  }
};

// DELETE /api/gate-passes/:id
exports.deleteGatePass = async (req, res) => {
  try {
    const deleted = await GatePass.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Gate pass not found.' });
    }
    return res.status(200).json({
      success: true,
      message: `Gate pass ${deleted.passNumber} deleted.`,
    });
  } catch (err) {
    console.error('Delete gate pass error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete gate pass.' });
  }
};