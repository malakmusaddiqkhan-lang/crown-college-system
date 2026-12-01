const express = require('express');
const router = express.Router();
const AcademicItem = require('../models/AcademicItem');
const StudentProfile = require('../models/StudentProfile');
const StaffProfile = require('../models/StaffProfile');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const VALID_CATEGORIES = ['diary', 'homework', 'class_schedule', 'test_schedule'];

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Normalizes class labels so "Class 4" and "Class 4th" (or extra spaces/case) match cleanly
function normalizeClassKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildNormalizedClassPattern(value) {
  const clean = String(value || '').trim();
  const match = clean.match(/^(.*?\b)(\d+)(?:st|nd|rd|th)?\b(.*)$/i);
  if (match) {
    const prefix = escapeRegex(match[1].trim());
    const num = escapeRegex(match[2]);
    const suffix = escapeRegex(match[3].trim());
    const prefixPart = prefix ? `${prefix}\\s+` : '';
    const suffixPart = suffix ? `\\s+${suffix}` : '';
    return new RegExp(`^${prefixPart}${num}(?:st|nd|rd|th)?${suffixPart}$`, 'i');
  }
  return new RegExp(`^${escapeRegex(clean)}$`, 'i');
}

// Matches short class labels like "ICS (Part-I)" or "FSc" against full student programOrClass
// values like "Computer Science / ICS (Part-I)" or "FSc Pre-Medical (Part-I)"
function matchesClassSegment(fullValue, shortValue) {
  const fullNorm = normalizeClassKey(fullValue);
  const shortNorm = normalizeClassKey(shortValue);
  if (!fullNorm || !shortNorm) return false;
  if (fullNorm === shortNorm) return true;

  const flexibleShort = escapeRegex(shortNorm).replace(
    /(\d+)(?:st|nd|rd|th)?/gi,
    '$1(?:st|nd|rd|th)?'
  );
  const segmentRegex = new RegExp(
    `(?:^|[\\/\\-,|]\\s*|\\b)${flexibleShort}(?:$|[\\/\\-,|]|\\b)`,
    'i'
  );
  return segmentRegex.test(fullNorm);
}

function classesMatch(classA, classB) {
  return matchesClassSegment(classA, classB) || matchesClassSegment(classB, classA);
}

async function getStudentProfileForUser(userId) {
  return (
    (await StudentProfile.findOne({ user: userId })) ||
    (await StudentProfile.findOne({ userId }))
  );
}

async function getStaffProfileForUser(userId) {
  return (
    (await StaffProfile.findOne({ user: userId })) ||
    (await StaffProfile.findOne({ userId }))
  );
}

// @route   POST /api/academics
// @desc    Teacher or Admin creates a Diary, Homework, Class Schedule, or Test Schedule item
// @access  Private/Teacher, Admin
router.post('/', protect, authorizeRoles('teacher', 'admin'), async (req, res) => {
  try {
    const {
      category,
      wing,
      programOrClass,
      section,
      subject,
      title,
      description,
      targetDate,
      scheduleDay,
      scheduleTime,
      totalMarks,
    } = req.body;

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        message: 'Invalid category. Must be diary, homework, class_schedule, or test_schedule.',
      });
    }
    if (!programOrClass || !String(programOrClass).trim()) {
      return res.status(400).json({ message: 'programOrClass is required.' });
    }
    if (!subject || !String(subject).trim()) {
      return res.status(400).json({ message: 'subject is required.' });
    }
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'title is required.' });
    }

    const cleanClass = String(programOrClass).trim();
    const cleanSection = section ? String(section).trim() : '';

    if (req.user.role === 'teacher') {
      const staffProfile = await getStaffProfileForUser(req.user._id);
      const assignedClasses = Array.isArray(staffProfile?.assignedClasses)
        ? staffProfile.assignedClasses.map((c) => String(c).trim()).filter(Boolean)
        : [];
      if (
        assignedClasses.length > 0 &&
        !assignedClasses.some((cls) => classesMatch(cls, cleanClass))
      ) {
        return res.status(403).json({
          message: `You are not assigned to ${cleanClass}. Ask Admin to assign this class to your account.`,
        });
      }
    }

    const item = await AcademicItem.create({
      category,
      wing: wing ? String(wing).trim() : '',
      programOrClass: cleanClass,
      section: cleanSection,
      subject: String(subject).trim(),
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      targetDate: targetDate ? String(targetDate).trim() : '',
      scheduleDay: scheduleDay ? String(scheduleDay).trim() : '',
      scheduleTime: scheduleTime ? String(scheduleTime).trim() : '',
      totalMarks:
        totalMarks !== undefined && totalMarks !== null && totalMarks !== ''
          ? Number(totalMarks)
          : null,
      createdBy: req.user._id,
      createdByName: req.user.fullName || req.user.username || 'Staff',
      createdByRole: req.user.role,
    });

    return res.status(201).json({
      message: cleanSection
        ? `Published to ${cleanClass} (Section ${cleanSection}).`
        : `Published to all sections of ${cleanClass}.`,
      item,
    });
  } catch (error) {
    console.error('Create academic item error:', error);
    return res.status(500).json({ message: 'Failed to create academic item.' });
  }
});

// @route   GET /api/academics
// @desc    Get academic items based on user role
// @access  Private/Student, Teacher, Admin
router.get('/', protect, authorizeRoles('student', 'teacher', 'admin'), async (req, res) => {
  try {
    const { category, programOrClass, search } = req.query;
    const query = {};
    const andConditions = [];

    if (category && VALID_CATEGORIES.includes(String(category))) {
      query.category = String(category);
    }

    let studentClassFilter = '';
    let teacherAssignedClasses = [];
    let adminClassFilter = '';

    if (req.user.role === 'student') {
      const profile = await getStudentProfileForUser(req.user._id);
      if (!profile || !profile.programOrClass) {
        return res.status(200).json({ items: [], profile: profile || null });
      }
      studentClassFilter = String(profile.programOrClass).trim();

      const studentSection = profile.section ? String(profile.section).trim() : '';
      if (studentSection) {
        const secRegex = new RegExp(`^${escapeRegex(studentSection)}$`, 'i');
        andConditions.push({
          $or: [{ section: '' }, { section: { $exists: false } }, { section: secRegex }],
        });
      }
    } else if (req.user.role === 'teacher') {
      const staffProfile = await getStaffProfileForUser(req.user._id);
      teacherAssignedClasses = Array.isArray(staffProfile?.assignedClasses)
        ? staffProfile.assignedClasses.map((c) => String(c).trim()).filter(Boolean)
        : [];

      if (programOrClass && String(programOrClass).trim()) {
        adminClassFilter = String(programOrClass).trim();
      } else if (teacherAssignedClasses.length === 0) {
        query.createdBy = req.user._id;
      }
    } else if (req.user.role === 'admin') {
      if (programOrClass && String(programOrClass).trim()) {
        adminClassFilter = String(programOrClass).trim();
      }
    }

    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({
        $or: [{ title: rx }, { subject: rx }, { description: rx }, { programOrClass: rx }],
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    let items = await AcademicItem.find(query).sort({ createdAt: -1 });

    if (studentClassFilter) {
      items = items.filter((it) => classesMatch(it.programOrClass, studentClassFilter));
    } else if (adminClassFilter) {
      items = items.filter((it) => classesMatch(it.programOrClass, adminClassFilter));
    } else if (req.user.role === 'teacher' && teacherAssignedClasses.length > 0) {
      items = items.filter((it) =>
        teacherAssignedClasses.some((cls) => classesMatch(it.programOrClass, cls))
      );
    }

    return res.status(200).json({ items });
  } catch (error) {
    console.error('Fetch academic items error:', error);
    return res.status(500).json({ message: 'Failed to load academic items.' });
  }
});

// @route   GET /api/academics/student/me
// @desc    Logged-in student gets full profile details (including Reg # & Barcode ID)
// @access  Private/Student
router.get('/student/me', protect, authorizeRoles('student'), async (req, res) => {
  try {
    const profile = await getStudentProfileForUser(req.user._id);
    if (!profile) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }
    return res.status(200).json({
      profile: {
        ...profile.toObject(),
        regNumber: profile.officeUse?.regNumber || profile.regNumber || '',
        studentName: profile.studentName || req.user.fullName,
        username: req.user.username,
      },
    });
  } catch (error) {
    console.error('Student profile fetch error:', error);
    return res.status(500).json({ message: 'Failed to load student profile.' });
  }
});

// @route   DELETE /api/academics/:id
// @desc    Delete an academic item (Creator teacher or Admin)
// @access  Private/Teacher, Admin
router.delete('/:id', protect, authorizeRoles('teacher', 'admin'), async (req, res) => {
  try {
    const item = await AcademicItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Academic item not found.' });
    }
    if (req.user.role !== 'admin' && String(item.createdBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to delete this item.' });
    }
    await item.deleteOne();
    return res.status(200).json({ message: 'Item deleted.' });
  } catch (error) {
    console.error('Delete academic item error:', error);
    return res.status(500).json({ message: 'Failed to delete academic item.' });
  }
});

module.exports = router;