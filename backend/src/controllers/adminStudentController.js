const mongoose = require('mongoose');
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

    const exactUsername = String(username).trim();
    const plainPassword = String(password);

    const user = await User.create({
      fullName: String(studentName).trim(),
      username: exactUsername,
      password: plainPassword,
      portalPassword: plainPassword,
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
          portalPassword: user.portalPassword,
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

    // Exclude heavy photoUrl from list responses and use .lean() for fast serialization
    const students = await StudentProfile.find(filter)
      .select('-photoUrl')
      .populate('user', 'username portalPassword isActive mustChangePassword')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: students.length,
      data: students,
    });
  } catch (error) {
    next(error);
  }
};

const getStudentById = async (req, res, next) => {
  try {
    const student = await StudentProfile.findById(req.params.id)
      .populate('user', 'username portalPassword isActive mustChangePassword')
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
        code: 'STUDENT_NOT_FOUND',
      });
    }

    res.status(200).json({
      success: true,
      data: student,
    });
  } catch (error) {
    next(error);
  }
};

const updateStudent = async (req, res, next) => {
  try {
    const student = await StudentProfile.findById(req.params.id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
        code: 'STUDENT_NOT_FOUND',
      });
    }

    const {
      studentName,
      fatherName,
      contactNumber,
      wing,
      programOrClass,
      section,
      sessionBatch,
      regNumber,
      username,
      password,
    } = req.body;

    if (studentName !== undefined && String(studentName).trim()) {
      student.studentName = String(studentName).trim();
    }
    if (fatherName !== undefined && String(fatherName).trim()) {
      student.fatherName = String(fatherName).trim();
    }
    if (contactNumber !== undefined && String(contactNumber).trim()) {
      student.contactNumber = String(contactNumber).trim();
    }
    if (wing !== undefined && String(wing).trim()) {
      student.wing = String(wing).trim();
    }
    if (programOrClass !== undefined && String(programOrClass).trim()) {
      student.programOrClass = String(programOrClass).trim();
    }
    if (section !== undefined) {
      student.section = String(section).trim();
    }
    if (sessionBatch !== undefined && String(sessionBatch).trim()) {
      student.sessionBatch = String(sessionBatch).trim();
    }
    if (regNumber !== undefined && String(regNumber).trim()) {
      student.officeUse = {
        ...(student.officeUse?.toObject ? student.officeUse.toObject() : student.officeUse || {}),
        regNumber: String(regNumber).trim(),
      };
    }

    await student.save();

    let updatedUser = null;
    if (student.user) {
      updatedUser = await User.findById(student.user).select('+password');
      if (updatedUser) {
        if (student.studentName) updatedUser.fullName = student.studentName;
        if (student.contactNumber) updatedUser.phone = student.contactNumber;
        if (username !== undefined && String(username).trim()) {
          updatedUser.username = String(username).trim();
        }
        if (password !== undefined && String(password).trim()) {
          if (String(password).length < 6) {
            return res.status(400).json({
              success: false,
              message: 'Password must be at least 6 characters.',
              code: 'WEAK_PASSWORD',
            });
          }
          const plainPwd = String(password);
          updatedUser.password = plainPwd;
          updatedUser.portalPassword = plainPwd;
        }
        await updatedUser.save();
      }
    }

    const populated = await StudentProfile.findById(student._id)
      .select('-photoUrl')
      .populate('user', 'username portalPassword isActive mustChangePassword')
      .lean();

    res.status(200).json({
      success: true,
      message: `Updated student record for ${populated.studentName}.`,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const student = await StudentProfile.findById(req.params.id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
        code: 'STUDENT_NOT_FOUND',
      });
    }

    const linkedUserId = student.user;
    const studentId = student._id;
    const db = mongoose.connection.db;

    if (db) {
      const relatedCollections = [
        'attendances',
        'feerecords',
        'fees',
        'feechallans',
        'dmcs',
        'gatepasses',
        'leaves',
        'complaints',
      ];
      const existingNames = new Set(
        (await db.listCollections().toArray()).map((c) => c.name)
      );

      const userOrConditions = [];
      if (linkedUserId) {
        userOrConditions.push(
          { user: linkedUserId },
          { userId: linkedUserId },
          { studentUser: linkedUserId }
        );
      }
      userOrConditions.push(
        { student: studentId },
        { studentId: studentId },
        { studentProfile: studentId }
      );

      for (const colName of relatedCollections) {
        if (existingNames.has(colName)) {
          await db.collection(colName).deleteMany({ $or: userOrConditions });
        }
      }
    }

    await StudentProfile.findByIdAndDelete(studentId);
    if (linkedUserId) {
      await User.findByIdAndDelete(linkedUserId);
    }

    res.status(200).json({
      success: true,
      message: `Deleted complete record for ${student.studentName}.`,
      data: { id: studentId },
    });
  } catch (error) {
    next(error);
  }
};

const getAdminOverview = async (req, res, next) => {
  try {
    const [totalStudents, totalTeachers, totalAccountants, wingCounts] = await Promise.all([
      StudentProfile.countDocuments(),
      User.countDocuments({ role: 'teacher' }),
      User.countDocuments({ role: 'accountant' }),
      StudentProfile.aggregate([
        { $group: { _id: '$wing', count: { $sum: 1 } } },
      ]),
    ]);

    const wingBreakdown = wingCounts.reduce((acc, item) => {
      if (item._id) acc[item._id] = item.count;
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

module.exports = {
  enrollStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  getAdminOverview,
};