const StudentPerformanceRecord = require('../models/StudentPerformanceRecord');
const StudentProfile = require('../models/StudentProfile');
const OmrPaper = require('../models/OmrPaper');
const COLLEGE_INFO = require('../constants/collegeInfo');

function computeGrade(pct) {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  if (pct >= 33) return 'E';
  return 'F';
}

function normalizePkPhone(rawPhone = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

function buildPerformanceWhatsAppPayload({ studentProfile, records, latestEntry }) {
  const guardianName =
    studentProfile?.guardianName || studentProfile?.fatherName || 'Parent / Guardian';
  const rawPhone =
    studentProfile?.guardianPhone ||
    studentProfile?.guardianContact ||
    studentProfile?.phone ||
    studentProfile?.contactNumber ||
    '';
  const studentName = studentProfile?.studentName || studentProfile?.user?.fullName || 'Student';
  const regNumber = studentProfile?.officeUse?.regNumber || studentProfile?.regNumber || '—';
  const classLabel = studentProfile?.programOrClass || studentProfile?.wing || '—';

  const summaryLines = (records || []).slice(0, 8).map(
    (r) =>
      `• [${r.category} - ${r.subject}] ${r.title}: ${r.obtainedMarks}/${r.totalMarks} (${r.percentage}%, Grade ${r.grade}) [${r.dateRecorded}]`
  );

  const lines = [
    `*${COLLEGE_INFO.name || 'CROWN COLLEGE OF SCIENCES'}*`,
    `📍 ${COLLEGE_INFO.address || 'Main GT Road, Rahimabad, Mingora, Swat'}`,
    ``,
    `📊 *STUDENT PERFORMANCE REVIEW REPORT*`,
    `Dear *${guardianName}*,`,
    `Academic performance update for *${studentName}* (Reg #: *${regNumber}*, Class: *${classLabel}*):`,
  ];

  if (latestEntry) {
    lines.push(
      ``,
      `🆕 *Latest Entry:* [${latestEntry.category} - ${latestEntry.subject}] ${latestEntry.title} — *${latestEntry.obtainedMarks}/${latestEntry.totalMarks}* (${latestEntry.percentage}%, Grade *${latestEntry.grade}*) on ${latestEntry.dateRecorded}`,
      latestEntry.remarks ? `📝 *Remarks:* ${latestEntry.remarks}` : null
    );
  }

  lines.push(
    ``,
    `📋 *Recent Homework / Assignments / Tests:*`,
    summaryLines.length > 0 ? summaryLines.join('\n') : 'No performance entries recorded yet.'
  );

  const whatsappMessage = lines.filter((l) => l !== null).join('\n');
  const normalizedPhone = normalizePkPhone(rawPhone);
  const whatsappUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

  return {
    guardianName,
    guardianPhone: rawPhone,
    normalizedPhone,
    whatsappMessage,
    whatsappUrl,
  };
}

// GET /api/performance
exports.listPerformanceData = async (req, res) => {
  try {
    const { studentUserId = '', category = '' } = req.query;

    const filter = {};
    if (studentUserId) filter.studentUser = studentUserId;
    if (category && ['Homework', 'Assignment', 'Test'].includes(category)) {
      filter.category = category;
    }

    const [records, profiles, papers] = await Promise.all([
      StudentPerformanceRecord.find(filter)
        .sort({ dateRecorded: -1, createdAt: -1 })
        .limit(250)
        .lean(),
      StudentProfile.find({})
        .populate('user', 'fullName username')
        .sort({ studentName: 1 })
        .lean(),
      OmrPaper.find(studentUserId ? { 'submissions.studentUser': studentUserId } : {})
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const students = profiles
      .filter((p) => p.user)
      .map((p) => {
        const guardianPhone =
          p.guardianPhone || p.guardianContact || p.phone || p.contactNumber || '';
        return {
          studentProfileId: p._id,
          studentUserId: p.user._id,
          fullName: p.studentName || p.user.fullName,
          regNumber: p.officeUse?.regNumber || p.regNumber || '',
          wing: p.wing || '',
          programOrClass: p.programOrClass || '',
          section: p.section || '',
          guardianName: p.guardianName || p.fatherName || '',
          guardianPhone,
          normalizedGuardianPhone: normalizePkPhone(guardianPhone),
        };
      });

    const existingSourceRefs = new Set(records.map((r) => r.sourceRef).filter(Boolean));
    const omrEntries = [];

    for (const paper of papers) {
      for (const sub of paper.submissions || []) {
        if (studentUserId && String(sub.studentUser) !== String(studentUserId)) continue;
        const sourceRef = `${paper.paperCode}-OMR`;
        if (existingSourceRefs.has(sourceRef) && !studentUserId) continue;

        omrEntries.push({
          _id: `omr-${paper._id}-${sub._id || sub.studentUser}`,
          studentUser: sub.studentUser,
          regNumber: sub.regNumber || '',
          studentName: sub.studentName,
          wing: paper.wing || '',
          programOrClass: sub.programOrClass || paper.programOrClass,
          section: '',
          category: 'Test',
          assessmentPart: 'Objective',
          subject: paper.subject,
          title: `${paper.title} (${paper.paperCode})`,
          obtainedMarks: sub.score,
          totalMarks: sub.maxScore,
          percentage: sub.percentage,
          grade: sub.grade,
          dateRecorded: sub.checkedAt
            ? new Date(sub.checkedAt).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
          remarks: `OMR Checked (${sub.correctCount}/${paper.totalQuestions} correct)`,
          sourceRef,
          isOmrReadonly: true,
        });
      }
    }

    const combined = [...records, ...omrEntries].sort((a, b) =>
      String(b.dateRecorded || '').localeCompare(String(a.dateRecorded || ''))
    );

    let whatsappShare = null;
    if (studentUserId) {
      const targetProfile =
        profiles.find((p) => p.user && String(p.user._id) === String(studentUserId)) || null;
      if (targetProfile) {
        whatsappShare = buildPerformanceWhatsAppPayload({
          studentProfile: targetProfile,
          records: combined.filter((r) => String(r.studentUser) === String(studentUserId)),
          latestEntry: null,
        });
      }
    }

    return res.status(200).json({
      success: true,
      records: combined,
      students,
      whatsappShare,
    });
  } catch (err) {
    console.error('List performance records error:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Failed to load student performance records.' });
  }
};

// POST /api/performance
exports.createPerformanceRecord = async (req, res) => {
  try {
    const {
      studentUserId,
      category = 'Homework',
      assessmentPart = 'General',
      subject,
      title,
      obtainedMarks,
      totalMarks,
      dateRecorded,
      remarks = '',
    } = req.body;

    if (!studentUserId || !subject || !String(subject).trim() || !title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Student, subject, and title are required.',
      });
    }

    const obtained = Number(obtainedMarks);
    const total = Number(totalMarks);
    if (Number.isNaN(obtained) || Number.isNaN(total) || total <= 0 || obtained < 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter valid obtained marks and total marks (> 0).',
      });
    }

    const sp = await StudentProfile.findOne({ user: studentUserId })
      .populate('user', 'fullName username')
      .lean();
    if (!sp || !sp.user) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const percentage = Number(Math.min(100, (obtained / total) * 100).toFixed(2));
    const grade = computeGrade(percentage);
    const validCategory = ['Homework', 'Assignment', 'Test'].includes(category)
      ? category
      : 'Homework';
    const validPart = ['Objective', 'Subjective', 'Practical', 'General'].includes(assessmentPart)
      ? assessmentPart
      : 'General';

    const record = await StudentPerformanceRecord.create({
      studentProfile: sp._id,
      studentUser: sp.user._id,
      regNumber: sp.officeUse?.regNumber || sp.regNumber || '',
      studentName: sp.studentName || sp.user.fullName,
      wing: sp.wing || '',
      programOrClass: sp.programOrClass || '',
      section: sp.section || '',
      category: validCategory,
      assessmentPart: validPart,
      subject: String(subject).trim(),
      title: String(title).trim(),
      obtainedMarks: obtained,
      totalMarks: total,
      percentage,
      grade,
      dateRecorded:
        dateRecorded && String(dateRecorded).trim()
          ? String(dateRecorded).trim()
          : new Date().toISOString().slice(0, 10),
      remarks: String(remarks || '').trim(),
      recordedBy: req.user._id,
    });

    const studentRecords = await StudentPerformanceRecord.find({ studentUser: sp.user._id })
      .sort({ dateRecorded: -1, createdAt: -1 })
      .limit(8)
      .lean();

    const whatsappShare = buildPerformanceWhatsAppPayload({
      studentProfile: sp,
      records: studentRecords,
      latestEntry: record,
    });

    return res.status(201).json({
      success: true,
      message: `${validCategory} performance record saved for ${record.studentName} (${record.obtainedMarks}/${record.totalMarks} • ${record.grade}). Guardian WhatsApp report ready.`,
      record,
      whatsappShare,
    });
  } catch (err) {
    console.error('Create performance record error:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Failed to save performance record.' });
  }
};

// DELETE /api/performance/:id
exports.deletePerformanceRecord = async (req, res) => {
  try {
    const deleted = await StudentPerformanceRecord.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Performance record not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Performance record removed.',
    });
  } catch (err) {
    console.error('Delete performance record error:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Failed to delete performance record.' });
  }
};