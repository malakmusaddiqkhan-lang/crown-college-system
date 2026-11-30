const fs = require('fs');
const path = require('path');
const HomeworkSubmission = require('../models/HomeworkSubmission');
const AcademicItem = require('../models/AcademicItem');
const StudentProfile = require('../models/StudentProfile');
const StudentPerformanceRecord = require('../models/StudentPerformanceRecord');

const UPLOAD_DIR = path.join(__dirname, '../../uploads/homework');

function computeGrade(pct) {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  if (pct >= 33) return 'E';
  return 'F';
}

const saveBase64File = (fileDataUrl, originalName = 'submission') => {
  if (!fileDataUrl || typeof fileDataUrl !== 'string') return null;

  const match = fileDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;

  const base64Content = match[2];
  const buffer = Buffer.from(base64Content, 'base64');

  const maxBytes = 4.5 * 1024 * 1024;
  if (buffer.length > maxBytes) {
    const err = new Error('Attachment size exceeds the 4.5 MB limit.');
    err.statusCode = 400;
    throw err;
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const ext = path.extname(originalName || '').replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const safeBase = path
    .basename(originalName || 'homework', path.extname(originalName || ''))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const uniqueFileName = `${Date.now()}-${safeBase || 'work'}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, uniqueFileName);

  fs.writeFileSync(fullPath, buffer);

  return {
    fileName: originalName || uniqueFileName,
    fileUrl: `/uploads/homework/${uniqueFileName}`,
    fileSize: buffer.length,
  };
};

// @desc    Student submits or updates homework/assignment work
// @route   POST /api/homework-submissions
// @access  Private (student)
const submitHomework = async (req, res, next) => {
  try {
    const {
      academicItemId,
      submissionText = '',
      linkUrl = '',
      fileDataUrl = '',
      fileName = '',
    } = req.body;

    if (!academicItemId) {
      return res.status(400).json({
        success: false,
        message: 'Assignment ID is required.',
      });
    }

    const assignment = await AcademicItem.findById(academicItemId);
    if (!assignment || assignment.category !== 'homework') {
      return res.status(404).json({
        success: false,
        message: 'Homework assignment not found.',
      });
    }

    const savedFile = fileDataUrl ? saveBase64File(fileDataUrl, fileName) : null;

    if (!String(submissionText).trim() && !String(linkUrl).trim() && !savedFile) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a file, provide a link, or enter your written response.',
      });
    }

    const profile =
      (await StudentProfile.findOne({ user: req.user._id })) ||
      (req.user.username
        ? await StudentProfile.findOne({ 'officeUse.regNumber': req.user.username })
        : null);

    const regNumber =
      profile?.officeUse?.regNumber || profile?.regNumber || req.user.username || '';

    const existing = await HomeworkSubmission.findOne({
      academicItem: assignment._id,
      studentUser: req.user._id,
    });

    const payload = {
      academicItem: assignment._id,
      studentUser: req.user._id,
      studentProfile: profile?._id || null,
      studentName: profile?.studentName || req.user.fullName || req.user.username,
      regNumber,
      programOrClass: profile?.programOrClass || assignment.programOrClass || '',
      section: profile?.section || assignment.section || '',
      subject: assignment.subject || '',
      assignmentTitle: assignment.title || '',
      submissionText: String(submissionText).trim(),
      linkUrl: String(linkUrl).trim(),
      status: 'Submitted',
    };

    if (savedFile) {
      payload.fileName = savedFile.fileName;
      payload.fileUrl = savedFile.fileUrl;
      payload.fileSize = savedFile.fileSize;
    } else if (existing) {
      payload.fileName = existing.fileName;
      payload.fileUrl = existing.fileUrl;
      payload.fileSize = existing.fileSize;
    }

    const submission = await HomeworkSubmission.findOneAndUpdate(
      { academicItem: assignment._id, studentUser: req.user._id },
      { $set: payload },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    return res.status(existing ? 200 : 201).json({
      success: true,
      message: existing
        ? 'Homework submission updated successfully.'
        : 'Homework submitted successfully.',
      submission,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    next(error);
  }
};

// @desc    Get homework submissions (own submissions for student; all/filtered for teacher/admin)
// @route   GET /api/homework-submissions
// @access  Private
const getHomeworkSubmissions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.studentUser = req.user._id;
    } else {
      if (req.query.academicItemId) {
        filter.academicItem = req.query.academicItemId;
      }
      if (req.query.programOrClass) {
        filter.programOrClass = req.query.programOrClass;
      }
      if (req.query.status && req.query.status !== 'ALL') {
        filter.status = req.query.status;
      }
    }

    const submissions = await HomeworkSubmission.find(filter)
      .populate('academicItem', 'subject title targetDate totalMarks programOrClass section')
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      submissions,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Teacher/Admin reviews or grades a homework submission and syncs to StudentPerformanceRecord
// @route   PATCH /api/homework-submissions/:id/review
// @access  Private (teacher, admin)
const reviewHomeworkSubmission = async (req, res, next) => {
  try {
    const {
      teacherFeedback = '',
      marksAwarded = null,
      totalMarks = null,
      status = 'Reviewed',
    } = req.body;

    const submission = await HomeworkSubmission.findById(req.params.id).populate(
      'academicItem',
      'subject title totalMarks programOrClass section wing'
    );

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Homework submission not found.',
      });
    }

    const parsedObtained =
      marksAwarded === '' || marksAwarded === null || marksAwarded === undefined
        ? null
        : Number(marksAwarded);

    if (parsedObtained !== null && (Number.isNaN(parsedObtained) || parsedObtained < 0)) {
      return res.status(400).json({
        success: false,
        message: 'Obtained marks must be 0 or greater.',
      });
    }

    const fallbackMax = Number(submission.academicItem?.totalMarks) || 10;
    const parsedTotal =
      totalMarks === '' || totalMarks === null || totalMarks === undefined
        ? fallbackMax
        : Number(totalMarks);

    if (Number.isNaN(parsedTotal) || parsedTotal <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Total marks must be greater than 0.',
      });
    }

    submission.status = ['Submitted', 'Reviewed'].includes(status) ? status : 'Reviewed';
    submission.teacherFeedback = String(teacherFeedback).trim();
    submission.marksAwarded = parsedObtained;
    await submission.save();

    // Sync into StudentPerformanceRecord so Admin Portal shows teacher remarks & marks
    const profile =
      (submission.studentProfile
        ? await StudentProfile.findById(submission.studentProfile)
        : null) ||
      (await StudentProfile.findOne({ user: submission.studentUser })) ||
      (submission.regNumber
        ? await StudentProfile.findOne({ 'officeUse.regNumber': submission.regNumber })
        : null);

    let syncedPerformance = false;
    if (profile) {
      const obtainedForRecord = parsedObtained !== null ? parsedObtained : parsedTotal;
      const percentage = Number(
        Math.min(100, (obtainedForRecord / parsedTotal) * 100).toFixed(2)
      );
      const grade = computeGrade(percentage);
      const sourceRef = `HW-${submission._id}`;

      const perfRemarks = [
        submission.teacherFeedback,
        `Teacher: ${req.user.fullName || req.user.username}`,
      ]
        .filter(Boolean)
        .join(' • ');

      await StudentPerformanceRecord.findOneAndUpdate(
        { sourceRef },
        {
          $set: {
            studentProfile: profile._id,
            studentUser: submission.studentUser,
            regNumber:
              submission.regNumber ||
              profile.officeUse?.regNumber ||
              profile.regNumber ||
              '',
            studentName: submission.studentName || profile.studentName,
            wing: profile.wing || submission.academicItem?.wing || '',
            programOrClass:
              submission.programOrClass ||
              profile.programOrClass ||
              submission.academicItem?.programOrClass ||
              'General',
            section:
              submission.section ||
              profile.section ||
              submission.academicItem?.section ||
              '',
            category: 'Homework',
            assessmentPart: 'General',
            subject:
              submission.subject ||
              submission.academicItem?.subject ||
              'Homework',
            title:
              submission.assignmentTitle ||
              submission.academicItem?.title ||
              'Homework Submission',
            obtainedMarks: obtainedForRecord,
            totalMarks: parsedTotal,
            percentage,
            grade,
            dateRecorded: new Date().toISOString().slice(0, 10),
            remarks: perfRemarks,
            sourceRef,
            recordedBy: req.user._id,
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
      syncedPerformance = true;
    }

    return res.status(200).json({
      success: true,
      message: syncedPerformance
        ? 'Homework review saved and synced to Admin Student Performance Records.'
        : 'Homework review saved.',
      submission,
      syncedPerformance,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitHomework,
  getHomeworkSubmissions,
  reviewHomeworkSubmission,
};