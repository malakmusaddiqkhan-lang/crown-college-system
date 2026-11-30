const OmrPaper = require('../models/OmrPaper');
const StudentProfile = require('../models/StudentProfile');
const StudentPerformanceRecord = require('../models/StudentPerformanceRecord');

function computeGrade(pct) {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  if (pct >= 33) return 'E';
  return 'F';
}

function buildNormalizedKey(totalQuestions, rawKey = []) {
  const map = new Map();
  if (Array.isArray(rawKey)) {
    for (const item of rawKey) {
      const qNum = Number(item.questionNumber);
      if (qNum >= 1 && qNum <= totalQuestions) {
        const opt = String(item.correctOption || '').toUpperCase();
        map.set(qNum, {
          questionText: String(item.questionText || '').trim(),
          optionA: String(item.optionA || 'Option A').trim(),
          optionB: String(item.optionB || 'Option B').trim(),
          optionC: String(item.optionC || 'Option C').trim(),
          optionD: String(item.optionD || 'Option D').trim(),
          correctOption: ['A', 'B', 'C', 'D'].includes(opt) ? opt : 'A',
        });
      }
    }
  }
  const key = [];
  for (let i = 1; i <= totalQuestions; i += 1) {
    const existing = map.get(i);
    key.push({
      questionNumber: i,
      questionText: existing?.questionText || '',
      optionA: existing?.optionA || 'Option A',
      optionB: existing?.optionB || 'Option B',
      optionC: existing?.optionC || 'Option C',
      optionD: existing?.optionD || 'Option D',
      correctOption: existing?.correctOption || 'A',
    });
  }
  return key;
}

function gradeSubmission(paper, rawAnswers = []) {
  const totalQ = paper.totalQuestions;
  const marksPerQ = Number(paper.marksPerQuestion) || 1;
  const wrongDed = Number(paper.wrongDeduction) || 0;

  const ansMap = new Map();
  if (Array.isArray(rawAnswers)) {
    for (const a of rawAnswers) {
      const qNum = Number(a.questionNumber);
      const opt = String(a.selectedOption || '').toUpperCase();
      if (qNum >= 1 && qNum <= totalQ) {
        ansMap.set(qNum, ['A', 'B', 'C', 'D'].includes(opt) ? opt : '');
      }
    }
  }

  const keyMap = new Map(
    (paper.answerKey || []).map((k) => [Number(k.questionNumber), String(k.correctOption || 'A')])
  );

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const normalizedAnswers = [];

  for (let i = 1; i <= totalQ; i += 1) {
    const selected = ansMap.get(i) || '';
    const expected = keyMap.get(i) || 'A';
    normalizedAnswers.push({ questionNumber: i, selectedOption: selected });

    if (!selected) {
      unansweredCount += 1;
    } else if (selected === expected) {
      correctCount += 1;
    } else {
      wrongCount += 1;
    }
  }

  const maxScore = Number((totalQ * marksPerQ).toFixed(2));
  const rawScore = correctCount * marksPerQ - wrongCount * wrongDed;
  const score = Number(Math.max(0, rawScore).toFixed(2));
  const percentage = maxScore > 0 ? Number(((score / maxScore) * 100).toFixed(2)) : 0;
  const grade = computeGrade(percentage);

  return {
    answers: normalizedAnswers,
    correctCount,
    wrongCount,
    unansweredCount,
    score,
    maxScore,
    percentage,
    grade,
    checkedAt: new Date(),
  };
}

async function syncToPerformanceReview({ paper, studentProfile, entry, userId }) {
  const today = new Date().toISOString().slice(0, 10);
  await StudentPerformanceRecord.findOneAndUpdate(
    {
      studentUser: entry.studentUser,
      sourceRef: `${paper.paperCode}-OMR`,
    },
    {
      studentProfile: studentProfile._id,
      studentUser: entry.studentUser,
      regNumber: entry.regNumber,
      studentName: entry.studentName,
      wing: studentProfile.wing || paper.wing || '',
      programOrClass: entry.programOrClass,
      section: studentProfile.section || '',
      category: 'Test',
      assessmentPart: 'Objective',
      subject: paper.subject,
      title: `${paper.title} (${paper.paperCode})`,
      obtainedMarks: entry.score,
      totalMarks: entry.maxScore,
      percentage: entry.percentage,
      grade: entry.grade,
      dateRecorded: today,
      remarks: `Checked via OMR (${entry.correctCount}/${paper.totalQuestions} correct) • Mode: Performance Review`,
      sourceRef: `${paper.paperCode}-OMR`,
      recordedBy: userId,
    },
    { upsert: true, new: true }
  );
}

// GET /api/omr/papers
exports.listOmrPapers = async (req, res) => {
  try {
    const [papers, profiles] = await Promise.all([
      OmrPaper.find({}).sort({ createdAt: -1 }).lean(),
      StudentProfile.find({})
        .populate('user', 'fullName username')
        .sort({ studentName: 1 })
        .lean(),
    ]);

    const students = profiles
      .filter((p) => p.user)
      .map((p) => ({
        studentProfileId: p._id,
        studentUserId: p.user._id,
        fullName: p.studentName || p.user.fullName,
        regNumber: p.officeUse?.regNumber || '',
        rollNumber: p.previousAcademics?.rollNumber || '',
        wing: p.wing || '',
        programOrClass: p.programOrClass || '',
      }));

    return res.status(200).json({ success: true, papers, students });
  } catch (err) {
    console.error('List OMR papers error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load OMR papers.' });
  }
};

// POST /api/omr/papers
exports.createOmrPaper = async (req, res) => {
  try {
    const {
      title,
      subject,
      wing = '',
      programOrClass,
      sessionYear = '',
      totalQuestions = 20,
      marksPerQuestion = 1,
      wrongDeduction = 0,
      answerKey = [],
    } = req.body;

    if (!title || !String(title).trim() || !subject || !String(subject).trim() || !programOrClass) {
      return res.status(400).json({
        success: false,
        message: 'Paper title, subject, and class/program are required.',
      });
    }

    const qCount = Math.min(150, Math.max(5, Number(totalQuestions) || 20));
    const count = await OmrPaper.countDocuments();
    const paperCode = `CCS-OMR-${String(count + 1).padStart(3, '0')}`;
    const normalizedKey = buildNormalizedKey(qCount, answerKey);

    const paper = await OmrPaper.create({
      paperCode,
      title: String(title).trim(),
      subject: String(subject).trim(),
      wing: String(wing || '').trim(),
      programOrClass: String(programOrClass).trim(),
      sessionYear: String(sessionYear || '').trim(),
      totalQuestions: qCount,
      marksPerQuestion: Math.max(0.25, Number(marksPerQuestion) || 1),
      wrongDeduction: Math.max(0, Number(wrongDeduction) || 0),
      answerKey: normalizedKey,
      submissions: [],
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `OMR Paper ${paper.paperCode} (${paper.totalQuestions} MCQs) created.`,
      paper,
    });
  } catch (err) {
    console.error('Create OMR paper error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create OMR paper.' });
  }
};

// PUT /api/omr/papers/:id/answer-key
exports.updateAnswerKey = async (req, res) => {
  try {
    const paper = await OmrPaper.findById(req.params.id);
    if (!paper) {
      return res.status(404).json({ success: false, message: 'OMR paper not found.' });
    }

    paper.answerKey = buildNormalizedKey(paper.totalQuestions, req.body.answerKey || []);
    paper.submissions = (paper.submissions || []).map((sub) => {
      const graded = gradeSubmission(paper, sub.answers);
      return {
        ...sub.toObject(),
        ...graded,
      };
    });

    await paper.save();
    return res.status(200).json({
      success: true,
      message: 'Questions & answer key updated; existing sheets re-graded.',
      paper,
    });
  } catch (err) {
    console.error('Update OMR answer key error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update answer key.' });
  }
};

// POST /api/omr/papers/:id/check
exports.checkStudentOmr = async (req, res) => {
  try {
    const paper = await OmrPaper.findById(req.params.id);
    if (!paper) {
      return res.status(404).json({ success: false, message: 'OMR paper not found.' });
    }

    const {
      studentUserId,
      rollNumber = '',
      answers = [],
      uploadedPaperUrl = '',
      uploadedPaperName = '',
      gradingMode = 'direct_subject_objective',
    } = req.body;

    if (!studentUserId) {
      return res.status(400).json({ success: false, message: 'Please select a student.' });
    }

    const sp = await StudentProfile.findOne({ user: studentUserId })
      .populate('user', 'fullName username')
      .lean();
    if (!sp || !sp.user) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const mode =
      gradingMode === 'performance_review' ? 'performance_review' : 'direct_subject_objective';
    const graded = gradeSubmission(paper, answers);

    const entry = {
      studentProfile: sp._id,
      studentUser: sp.user._id,
      regNumber: sp.officeUse?.regNumber || '',
      rollNumber: String(rollNumber || '').trim() || sp.previousAcademics?.rollNumber || '',
      studentName: sp.studentName || sp.user.fullName,
      programOrClass: sp.programOrClass || paper.programOrClass,
      uploadedPaperUrl: String(uploadedPaperUrl || '').trim(),
      uploadedPaperName: String(uploadedPaperName || '').trim(),
      gradingMode: mode,
      savedToPerformance: mode === 'performance_review',
      ...graded,
    };

    const existingIdx = paper.submissions.findIndex(
      (s) => String(s.studentUser) === String(sp.user._id)
    );
    if (existingIdx >= 0) {
      paper.submissions[existingIdx] = entry;
    } else {
      paper.submissions.unshift(entry);
    }

    await paper.save();

    if (mode === 'performance_review') {
      await syncToPerformanceReview({
        paper,
        studentProfile: sp,
        entry,
        userId: req.user._id,
      });
    }

    const savedSubmission = paper.submissions.find(
      (s) => String(s.studentUser) === String(sp.user._id)
    );

    const modeLabel =
      mode === 'performance_review'
        ? 'Saved to Student Performance Review'
        : `Direct ${paper.subject} Objective Grade`;

    return res.status(200).json({
      success: true,
      message: `${entry.studentName}: ${entry.score}/${entry.maxScore} (${entry.percentage}%, Grade ${entry.grade}) — ${modeLabel}.`,
      submission: savedSubmission,
      paper,
    });
  } catch (err) {
    console.error('Check student OMR error:', err);
    return res.status(500).json({ success: false, message: 'Failed to grade OMR sheet.' });
  }
};

// DELETE /api/omr/papers/:id
exports.deleteOmrPaper = async (req, res) => {
  try {
    const deleted = await OmrPaper.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'OMR paper not found.' });
    }
    return res.status(200).json({ success: true, message: `OMR Paper ${deleted.paperCode} deleted.` });
  } catch (err) {
    console.error('Delete OMR paper error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete OMR paper.' });
  }
};