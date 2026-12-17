const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const StaffProfile = require('../models/StaffProfile');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeDateInput(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return getTodayDateString();
  const trimmed = dateStr.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : getTodayDateString();
}

// Normalize class strings so "Class 4" and "Class 4th" match cleanly
function normalizeClassKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/\s+/g, ' ');
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexibleClassRegex(className) {
  const clean = String(className || '').trim();
  const escaped = escapeRegExp(clean);
  const flexible = escaped.replace(/(\d+)(?:st|nd|rd|th)?/gi, '$1(?:st|nd|rd|th)?');
  return new RegExp(`^${flexible}$`, 'i');
}

// Matches assigned classes like "ICS (Part-I)" or "FSc" against student programOrClass
// values like "Computer Science / ICS (Part-I)" or "FSc Pre-Medical (Part-I)"
function matchesAssignedClass(studentProgramOrClass, assignedClassName) {
  const studentNorm = normalizeClassKey(studentProgramOrClass);
  const assignedNorm = normalizeClassKey(assignedClassName);
  if (!studentNorm || !assignedNorm) return false;
  if (studentNorm === assignedNorm) return true;

  // Match as a whole phrase/segment (e.g., after " / " or at start/word boundary)
  const flexibleAssigned = escapeRegExp(assignedNorm).replace(
    /(\d+)(?:st|nd|rd|th)?/gi,
    '$1(?:st|nd|rd|th)?'
  );
  const segmentRegex = new RegExp(
    `(?:^|[\\/\\-,|]\\s*|\\b)${flexibleAssigned}(?:$|[\\/\\-,|]|\\b)`,
    'i'
  );
  return segmentRegex.test(studentNorm);
}

// Helper: find student or staff by barcode code (regNumber or employeeId)
async function findPersonByCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code) return null;

  const exactRegex = new RegExp(`^${escapeRegExp(code)}$`, 'i');

  const studentProfile = await StudentProfile.findOne({
    $or: [{ 'officeUse.regNumber': exactRegex }, { regNumber: exactRegex }],
  }).populate('user', 'fullName username role isActive');

  if (studentProfile && studentProfile.user) {
    return {
      userId: studentProfile.user._id,
      role: 'student',
      identifierCode: studentProfile.officeUse?.regNumber || studentProfile.regNumber || code,
      fullName: studentProfile.user.fullName,
      wing: studentProfile.wing || '',
      programOrClass: studentProfile.programOrClass || '',
      section: studentProfile.section || '',
    };
  }

  const staffProfile = await StaffProfile.findOne({ employeeId: exactRegex }).populate(
    'user',
    'fullName username role isActive'
  );
  if (staffProfile && staffProfile.user) {
    const staffRole = staffProfile.user.role === 'accountant' ? 'accountant' : 'teacher';
    return {
      userId: staffProfile.user._id,
      role: staffRole,
      identifierCode: staffProfile.employeeId,
      fullName: staffProfile.user.fullName,
      wing: staffProfile.assignedWing || '',
      programOrClass: Array.isArray(staffProfile.assignedClasses)
        ? staffProfile.assignedClasses.join(', ')
        : '',
      section: '',
    };
  }

  return null;
}

// @route   POST /api/attendance/barcode-scan
// @desc    Admin scans student or staff barcode -> marks Present for the date
// @access  Private/Admin
router.post('/barcode-scan', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { code, date, notes } = req.body;
    const person = await findPersonByCode(code);

    if (!person) {
      return res.status(404).json({
        message: `No active Student (Reg #) or Staff (Employee ID) found for "${code}".`,
      });
    }

    const attendanceDate = normalizeDateInput(date);

    const record = await Attendance.findOneAndUpdate(
      { userId: person.userId, attendanceDate },
      {
        $set: {
          role: person.role,
          identifierCode: person.identifierCode,
          fullName: person.fullName,
          wing: person.wing,
          programOrClass: person.programOrClass,
          section: person.section,
          attendanceDate,
          status: 'Present',
          source: 'Barcode',
          markedBy: req.user._id,
          markedByName: req.user.fullName,
          ...(notes !== undefined ? { notes: String(notes).trim() } : {}),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      message: `${person.fullName} (${person.role.toUpperCase()}) marked Present via Barcode.`,
      record,
    });
  } catch (error) {
    console.error('Barcode scan error:', error);
    return res.status(500).json({ message: 'Failed to record barcode attendance.' });
  }
});

// @route   POST /api/attendance/manual
// @desc    Admin marks manual attendance for any student, teacher, or accountant
// @access  Private/Admin
router.post('/manual', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { userId, status, date, notes } = req.body;
    if (!userId || !['Present', 'Absent', 'Leave'].includes(status)) {
      return res
        .status(400)
        .json({ message: 'Valid userId and status (Present, Absent, Leave) are required.' });
    }

    const targetUser = await User.findById(userId).select('fullName username role');
    if (!targetUser || !['student', 'teacher', 'accountant'].includes(targetUser.role)) {
      return res.status(404).json({ message: 'Target student or staff user not found.' });
    }

    let identifierCode = targetUser.username;
    let wing = '';
    let programOrClass = '';
    let section = '';

    if (targetUser.role === 'student') {
      const sp = await StudentProfile.findOne({ user: targetUser._id });
      if (sp) {
        identifierCode = sp.officeUse?.regNumber || sp.regNumber || targetUser.username;
        wing = sp.wing || '';
        programOrClass = sp.programOrClass || '';
        section = sp.section || '';
      }
    } else {
      const stp = await StaffProfile.findOne({ user: targetUser._id });
      if (stp) {
        identifierCode = stp.employeeId || targetUser.username;
        wing = stp.assignedWing || '';
        programOrClass = Array.isArray(stp.assignedClasses) ? stp.assignedClasses.join(', ') : '';
      }
    }

    const attendanceDate = normalizeDateInput(date);

    const record = await Attendance.findOneAndUpdate(
      { userId: targetUser._id, attendanceDate },
      {
        $set: {
          role: targetUser.role,
          identifierCode,
          fullName: targetUser.fullName,
          wing,
          programOrClass,
          section,
          attendanceDate,
          status,
          source: 'Manual',
          markedBy: req.user._id,
          markedByName: req.user.fullName,
          notes: notes ? String(notes).trim() : '',
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      message: `Attendance updated to ${status} for ${targetUser.fullName}.`,
      record,
    });
  } catch (error) {
    console.error('Manual attendance error:', error);
    return res.status(500).json({ message: 'Failed to save manual attendance.' });
  }
});

// @route   GET /api/attendance
// @desc    Admin views unified attendance records across students, teachers & accountants
// @access  Private/Admin
router.get('/', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { date, month, role, programOrClass, status, search } = req.query;
    const query = {};

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(date).trim())) {
      query.attendanceDate = String(date).trim();
    } else if (month && /^\d{4}-\d{2}$/.test(String(month).trim())) {
      query.attendanceDate = new RegExp(`^${escapeRegExp(String(month).trim())}-`);
    }

    if (role && ['student', 'teacher', 'accountant'].includes(String(role))) {
      query.role = String(role);
    }
    if (status && ['Present', 'Absent', 'Leave'].includes(String(status))) {
      query.status = String(status);
    }
    if (programOrClass && String(programOrClass).trim()) {
      query.programOrClass = buildFlexibleClassRegex(programOrClass);
    }
    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegExp(String(search).trim()), 'i');
      query.$or = [{ fullName: rx }, { identifierCode: rx }, { programOrClass: rx }];
    }

    const records = await Attendance.find(query).sort({ attendanceDate: -1, updatedAt: -1 });
    return res.status(200).json({ records });
  } catch (error) {
    console.error('Fetch attendance error:', error);
    return res.status(500).json({ message: 'Failed to load attendance records.' });
  }
});

// @route   GET /api/attendance/teacher/classes
// @desc    Get assigned classes/subjects for logged-in teacher + student counts
// @access  Private/Teacher
router.get('/teacher/classes', protect, authorizeRoles('teacher'), async (req, res) => {
  try {
    const staffProfile = await StaffProfile.findOne({ user: req.user._id });
    const assignedClasses = Array.isArray(staffProfile?.assignedClasses)
      ? staffProfile.assignedClasses.filter(Boolean)
      : [];
    const assignedSubjects = Array.isArray(staffProfile?.assignedSubjects)
      ? staffProfile.assignedSubjects.filter(Boolean)
      : [];

    const allStudents = await StudentProfile.find({}).populate('user', 'fullName isActive');
    const activeStudents = allStudents.filter((s) => s.user && s.user.isActive !== false);

    const classesWithCounts = assignedClasses.map((className) => {
      const count = activeStudents.filter((s) =>
        matchesAssignedClass(s.programOrClass, className)
      ).length;
      return { className, studentCount: count };
    });

    return res.status(200).json({
      assignedWing: staffProfile?.assignedWing || '',
      assignedClasses,
      assignedSubjects,
      classesWithCounts,
      totalAllStudents: activeStudents.length,
    });
  } catch (error) {
    console.error('Teacher classes error:', error);
    return res.status(500).json({ message: 'Failed to load assigned classes.' });
  }
});

// @route   GET /api/attendance/teacher/class-students?className=...&date=YYYY-MM-DD
// @desc    Get students for a specific class along with existing attendance for that date
// @access  Private/Teacher
router.get('/teacher/class-students', protect, authorizeRoles('teacher'), async (req, res) => {
  try {
    const { className, date } = req.query;
    const attendanceDate = normalizeDateInput(date);

    const staffProfile = await StaffProfile.findOne({ user: req.user._id });
    const assignedClasses = Array.isArray(staffProfile?.assignedClasses)
      ? staffProfile.assignedClasses.filter(Boolean)
      : [];

    const selectedClass = className ? String(className).trim() : assignedClasses[0] || '';
    if (!selectedClass) {
      return res.status(200).json({ className: '', date: attendanceDate, students: [] });
    }

    const allStudentProfiles = await StudentProfile.find({}).populate(
      'user',
      'fullName username isActive'
    );
    const studentProfiles = allStudentProfiles.filter(
      (sp) =>
        sp.user &&
        sp.user.isActive !== false &&
        matchesAssignedClass(sp.programOrClass, selectedClass)
    );

    const studentUserIds = studentProfiles.map((sp) => sp.user._id);
    const existingRecords = await Attendance.find({
      userId: { $in: studentUserIds },
      attendanceDate,
    });

    const recordMap = new Map(existingRecords.map((r) => [String(r.userId), r]));

    const students = studentProfiles
      .map((sp) => {
        const existing = recordMap.get(String(sp.user._id));
        return {
          userId: sp.user._id,
          fullName: sp.user.fullName,
          regNumber: sp.officeUse?.regNumber || sp.regNumber || '',
          wing: sp.wing,
          programOrClass: sp.programOrClass,
          section: sp.section,
          status: existing ? existing.status : 'Present',
          source: existing ? existing.source : null,
          notes: existing ? existing.notes : '',
        };
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));

    return res.status(200).json({
      className: selectedClass,
      date: attendanceDate,
      students,
    });
  } catch (error) {
    console.error('Teacher class students error:', error);
    return res.status(500).json({ message: 'Failed to load class students.' });
  }
});

// @route   POST /api/attendance/teacher/class-submit
// @desc    Teacher saves attendance (Present / Absent / Leave) for students in a class
// @access  Private/Teacher
router.post('/teacher/class-submit', protect, authorizeRoles('teacher'), async (req, res) => {
  try {
    const { className, date, records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ message: 'No student attendance items provided.' });
    }

    const attendanceDate = normalizeDateInput(date);
    const staffProfile = await StaffProfile.findOne({ user: req.user._id });
    const assignedClasses = Array.isArray(staffProfile?.assignedClasses)
      ? staffProfile.assignedClasses.filter(Boolean)
      : [];

    if (
      className &&
      assignedClasses.length > 0 &&
      !assignedClasses.some(
        (cls) => matchesAssignedClass(cls, className) || matchesAssignedClass(className, cls)
      )
    ) {
      return res.status(403).json({ message: 'You are not assigned to this class.' });
    }

    let savedCount = 0;

    for (const item of records) {
      if (!item.userId || !['Present', 'Absent', 'Leave'].includes(item.status)) continue;

      const sp = await StudentProfile.findOne({ user: item.userId }).populate('user', 'fullName');
      if (!sp || !sp.user) continue;

      await Attendance.findOneAndUpdate(
        { userId: sp.user._id, attendanceDate },
        {
          $set: {
            role: 'student',
            identifierCode: sp.officeUse?.regNumber || sp.regNumber || '',
            fullName: sp.user.fullName,
            wing: sp.wing || '',
            programOrClass: sp.programOrClass || className || '',
            section: sp.section || '',
            attendanceDate,
            status: item.status,
            source: 'Teacher-Portal',
            markedBy: req.user._id,
            markedByName: req.user.fullName,
            notes: item.notes ? String(item.notes).trim() : '',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      savedCount += 1;
    }

    return res.status(200).json({
      message: `Saved attendance for ${savedCount} student(s) on ${attendanceDate}.`,
      savedCount,
    });
  } catch (error) {
    console.error('Teacher class submit error:', error);
    return res.status(500).json({ message: 'Failed to submit class attendance.' });
  }
});

// @route   GET /api/attendance/student/my-records
// @desc    Logged-in student views their own attendance records & summary
// @access  Private/Student
router.get('/student/my-records', protect, authorizeRoles('student'), async (req, res) => {
  try {
    const records = await Attendance.find({ userId: req.user._id }).sort({ attendanceDate: -1 });

    const summary = records.reduce(
      (acc, rec) => {
        acc.total += 1;
        if (rec.status === 'Present') acc.present += 1;
        else if (rec.status === 'Absent') acc.absent += 1;
        else if (rec.status === 'Leave') acc.leave += 1;
        return acc;
      },
      { total: 0, present: 0, absent: 0, leave: 0 }
    );

    const percentage = summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : 0;

    return res.status(200).json({
      summary: { ...summary, percentage },
      records,
    });
  } catch (error) {
    console.error('Student attendance error:', error);
    return res.status(500).json({ message: 'Failed to load student attendance.' });
  }
});

module.exports = router;
