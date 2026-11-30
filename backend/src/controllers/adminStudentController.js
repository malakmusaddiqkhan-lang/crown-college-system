const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');

const enrollStudent = async (req, res, next) => {
  try {
    const {
      username,
      password,
      studentName,
      fatherName,
      dob,
      gender,
      address,
      permanentAddress,
      contactNumber,
      wing,
      programOrClass,
      section,
      sessionBatch,
      photoUrl,
      guardian,
      previousAcademics,
      officeUse,
    } = req.body;

    if (
      !username ||
      !password ||
      !studentName ||
      !fatherName ||
      !dob ||
      !gender ||
      !address ||
      !permanentAddress ||
      !contactNumber ||
      !wing ||
      !programOrClass ||
      !section ||
      !sessionBatch ||
      !guardian?.name ||
      !guardian?.relation ||
      !guardian?.contactNumber ||
      !guardian?.cnic ||
      !officeUse?.regNumber ||
      !officeUse?.admissionDate
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please fill all required student, guardian, office, and login fields.',
        code: 'MISSING_STUDENT_FIELDS',
      });
    }

    const user = await User.create({
      fullName: String(studentName).trim(),
      username: String(username).trim().toLowerCase(),
      password,
      role: 'student',
      phone: String(contactNumber).trim(),
      mustChangePassword: true,
      createdBy: req.user._id,
    });

    const studentProfile = await StudentProfile.create({
      user: user._id,
      studentName: String(studentName).trim(),
      fatherName: String(fatherName).trim(),
      dob,
      gender,
      address: String(address).trim(),
      permanentAddress: String(permanentAddress).trim(),
      contactNumber: String(contactNumber).trim(),
      wing,
      programOrClass: String(programOrClass).trim(),
      section: String(section).trim(),
      sessionBatch: String(sessionBatch).trim(),
      photoUrl: photoUrl || '',
      guardian: {
        name: String(guardian.name).trim(),
        fatherName: guardian.fatherName ? String(guardian.fatherName).trim() : '',
        relation: String(guardian.relation).trim(),
        contactNumber: String(guardian.contactNumber).trim(),
        gender: guardian.gender || 'Male',
        cnic: String(guardian.cnic).trim(),
        address: guardian.address ? String(guardian.address).trim() : '',
        occupation: guardian.occupation ? String(guardian.occupation).trim() : '',
      },
      previousAcademics: previousAcademics || {},
      officeUse: {
        regNumber: String(officeUse.regNumber).trim(),
        fileNumber: officeUse.fileNumber ? String(officeUse.fileNumber).trim() : 'N/A',
        certificateNumber: officeUse.certificateNumber
          ? String(officeUse.certificateNumber).trim()
          : 'N/A',
        admissionDate: officeUse.admissionDate,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Student enrolled and Student Portal credentials created.',
      data: {
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          isActive: user.isActive,
          mustChangePassword: user.mustChangePassword,
        },
        student: studentProfile,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getStudents = async (req, res, next) => {
  try {
    const { wing, programOrClass, search } = req.query;
    const filter = {};

    if (wing) filter.wing = wing;
    if (programOrClass) filter.programOrClass = programOrClass;

    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { studentName: { $regex: q, $options: 'i' } },
        { fatherName: { $regex: q, $options: 'i' } },
        { 'officeUse.regNumber': { $regex: q, $options: 'i' } },
        { 'guardian.cnic': { $regex: q, $options: 'i' } },
        { contactNumber: { $regex: q, $options: 'i' } },
      ];
    }

    const students = await StudentProfile.find(filter)
      .populate('user', 'username isActive mustChangePassword')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: students.length,
      data: students,
    });
  } catch (error) {
    next(error);
  }
};

const getAdminOverview = async (req, res, next) => {
  try {
    const [totalStudents, totalTeachers, totalAccountants, allStudents] = await Promise.all([
      StudentProfile.countDocuments(),
      User.countDocuments({ role: 'teacher' }),
      User.countDocuments({ role: 'accountant' }),
      StudentProfile.find({}, 'wing'),
    ]);

    const wingBreakdown = allStudents.reduce((acc, s) => {
      acc[s.wing] = (acc[s.wing] || 0) + 1;
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalAccountants,
        totalStaffAndStudents: totalStudents + totalTeachers + totalAccountants,
        wingBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { enrollStudent, getStudents, getAdminOverview };