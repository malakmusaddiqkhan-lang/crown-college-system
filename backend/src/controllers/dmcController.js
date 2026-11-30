const StudentProfile = require('../models/StudentProfile');
const DmcRecord = require('../models/DmcRecord');

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function normalizeDate(val, fallback = todayStr()) {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : fallback;
}

// BISE Swat / KP Board standard percentage grading scale
function computeGradeFromPct(pct) {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  if (pct >= 33) return 'E';
  return 'F';
}

function computeGpaFromPct(pct) {
  if (pct >= 80) return 4.0;
  if (pct >= 70) return 3.7;
  if (pct >= 60) return 3.3;
  if (pct >= 50) return 2.7;
  if (pct >= 40) return 2.0;
  if (pct >= 33) return 1.5;
  return 0.0;
}

function computeDmcSummary(rawSubjects) {
  const subjects = [];
  let failedSubjectsCount = 0;

  for (const s of rawSubjects) {
    const name = String(s.subjectName || '').trim();
    if (!name) continue;

    const theoryTotal = Math.max(0, Number(s.theoryTotal) || 0);
    const theoryObtained = Math.min(theoryTotal, Math.max(0, Number(s.theoryObtained) || 0));
    const practicalTotal = Math.max(0, Number(s.practicalTotal) || 0);
    const practicalObtained = Math.min(
      practicalTotal,
      Math.max(0, Number(s.practicalObtained) || 0)
    );

    const hasSplit = theoryTotal > 0 || practicalTotal > 0;
    const totalMarks = hasSplit
      ? theoryTotal + practicalTotal
      : Math.max(0, Number(s.totalMarks) || 100);
    const obtainedMarks = hasSplit
      ? theoryObtained + practicalObtained
      : Math.min(totalMarks, Math.max(0, Number(s.obtainedMarks) || 0));

    const pct = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;
    const passThreshold = totalMarks > 0 ? totalMarks * 0.33 : 0;
    const isPass = totalMarks === 0 || obtainedMarks >= passThreshold;
    const grade = isPass ? computeGradeFromPct(pct) : 'F';

    if (!isPass) failedSubjectsCount += 1;

    subjects.push({
      subjectName: name,
      subjectCode: String(s.subjectCode || '').trim(),
      theoryTotal,
      theoryObtained,
      practicalTotal,
      practicalObtained,
      totalMarks,
      obtainedMarks,
      percentage: pct,
      grade,
      status: isPass ? 'PASS' : 'FAIL',
    });
  }

  const totalMaxMarks = subjects.reduce((sum, item) => sum + item.totalMarks, 0);
  const totalObtainedMarks = subjects.reduce((sum, item) => sum + item.obtainedMarks, 0);
  const percentage =
    totalMaxMarks > 0 ? Number(((totalObtainedMarks / totalMaxMarks) * 100).toFixed(2)) : 0;

  let resultStatus = 'PASS';
  if (failedSubjectsCount === 1 || failedSubjectsCount === 2) {
    resultStatus = 'SUPPLY';
  } else if (failedSubjectsCount > 2 || percentage < 33) {
    resultStatus = 'FAIL';
  }

  const overallGrade = resultStatus === 'PASS' ? computeGradeFromPct(percentage) : 'F';
  const gpa = resultStatus === 'PASS' ? computeGpaFromPct(percentage) : 0;

  return {
    subjects,
    totalMaxMarks,
    totalObtainedMarks,
    percentage,
    gpa,
    overallGrade,
    resultStatus,
  };
}

async function generateUniqueSerial() {
  const prefix = `CCS-DMC-${todayStr().replace(/-/g, '').slice(2)}`;
  const count = await DmcRecord.countDocuments();
  let seq = count + 1;
  while (true) {
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const exists = await DmcRecord.exists({ serialNumber: candidate });
    if (!exists) return candidate;
    seq += 1;
  }
}

// GET /api/dmc/students
exports.listStudentsForDmc = async (req, res) => {
  try {
    const profiles = await StudentProfile.find({})
      .populate('user', 'fullName username isActive')
      .sort({ studentName: 1 })
      .lean();

    const students = profiles
      .filter((p) => p.user)
      .map((p) => ({
        studentProfileId: p._id,
        studentUserId: p.user._id,
        fullName: p.studentName || p.user.fullName,
        fatherName: p.fatherName || '',
        regNumber: p.officeUse?.regNumber || '',
        rollNumber: p.previousAcademics?.rollNumber || p.officeUse?.certificateNumber || '',
        wing: p.wing || '',
        programOrClass: p.programOrClass || '',
        section: p.section || '',
        sessionBatch: p.sessionBatch || '',
      }));

    return res.status(200).json({ success: true, students });
  } catch (err) {
    console.error('List students for DMC error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load students for DMC.' });
  }
};

// GET /api/dmc/records
exports.listDmcRecords = async (req, res) => {
  try {
    const { programOrClass, search } = req.query;
    let records = await DmcRecord.find({}).sort({ createdAt: -1 }).lean();

    if (programOrClass && String(programOrClass).trim()) {
      const cFilter = String(programOrClass).trim().toLowerCase();
      records = records.filter((r) => String(r.programOrClass || '').toLowerCase().includes(cFilter));
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      records = records.filter(
        (r) =>
          String(r.serialNumber || '').toLowerCase().includes(q) ||
          String(r.studentName || '').toLowerCase().includes(q) ||
          String(r.regNumber || '').toLowerCase().includes(q) ||
          String(r.rollNumber || '').toLowerCase().includes(q) ||
          String(r.examTitle || '').toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, records });
  } catch (err) {
    console.error('List DMC records error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch DMC records.' });
  }
};

// POST /api/dmc/records
exports.createDmcRecord = async (req, res) => {
  try {
    const {
      studentUserId,
      rollNumber = '',
      examTitle,
      examType = 'Annual',
      sessionYear = '',
      issueDate,
      subjects = [],
      remarks = '',
    } = req.body;

    if (!studentUserId) {
      return res.status(400).json({ success: false, message: 'Please select a student.' });
    }
    if (!examTitle || !String(examTitle).trim()) {
      return res.status(400).json({ success: false, message: 'Examination title is required.' });
    }

    const sp = await StudentProfile.findOne({ user: studentUserId })
      .populate('user', 'fullName username')
      .lean();

    if (!sp || !sp.user) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const summary = computeDmcSummary(Array.isArray(subjects) ? subjects : []);
    if (summary.subjects.length === 0 || summary.totalMaxMarks <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Add at least one subject with valid maximum marks.',
      });
    }

    const serialNumber = await generateUniqueSerial();
    const record = await DmcRecord.create({
      serialNumber,
      boardPattern: 'BISE Swat Pattern',
      studentProfile: sp._id,
      studentUser: sp.user._id,
      regNumber: sp.officeUse?.regNumber || 'N/A',
      rollNumber: String(rollNumber || '').trim() || sp.previousAcademics?.rollNumber || 'N/A',
      studentName: sp.studentName || sp.user.fullName,
      fatherName: sp.fatherName || '',
      wing: sp.wing || '',
      programOrClass: sp.programOrClass || '',
      section: sp.section || '',
      sessionBatch: sp.sessionBatch || '',
      examTitle: String(examTitle).trim(),
      examType,
      sessionYear: String(sessionYear || '').trim() || sp.sessionBatch || '',
      issueDate: normalizeDate(issueDate, todayStr()),
      subjects: summary.subjects,
      totalMaxMarks: summary.totalMaxMarks,
      totalObtainedMarks: summary.totalObtainedMarks,
      percentage: summary.percentage,
      gpa: summary.gpa,
      overallGrade: summary.overallGrade,
      resultStatus: summary.resultStatus,
      remarks: String(remarks || '').trim(),
      createdBy: req.user._id,
      createdByName: req.user.fullName,
    });

    return res.status(201).json({
      success: true,
      message: `DMC ${record.serialNumber} generated for ${record.studentName}.`,
      record,
    });
  } catch (err) {
    console.error('Create DMC error:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate DMC.' });
  }
};

// DELETE /api/dmc/records/:id
exports.deleteDmcRecord = async (req, res) => {
  try {
    const deleted = await DmcRecord.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'DMC record not found.' });
    }
    return res.status(200).json({ success: true, message: `DMC ${deleted.serialNumber} deleted.` });
  } catch (err) {
    console.error('Delete DMC error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete DMC record.' });
  }
};