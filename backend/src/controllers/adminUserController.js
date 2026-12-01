const User = require('../models/User');
const StaffProfile = require('../models/StaffProfile');

const createStaffAccount = async (req, res, next) => {
  try {
    const {
      fullName,
      username,
      password,
      role,
      email,
      phone,
      employeeId,
      fatherName,
      cnic,
      qualification,
      designation,
      assignedSubjects,
      assignedClasses,
      address,
      joiningDate,
    } = req.body;

    if (!['teacher', 'accountant'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Staff role must be 'teacher' or 'accountant'.",
        code: 'INVALID_STAFF_ROLE',
      });
    }

    if (!fullName || !username || !password || !employeeId) {
      return res.status(400).json({
        success: false,
        message: 'Full name, username, password, and employee ID are required.',
        code: 'MISSING_STAFF_FIELDS',
      });
    }

    const exactUsername = String(username).trim();
    const plainPassword = String(password);

    const user = await User.create({
      fullName: String(fullName).trim(),
      username: exactUsername,
      password: plainPassword,
      portalPassword: plainPassword,
      role,
      email: email ? String(email).trim().toLowerCase() : '',
      phone: phone ? String(phone).trim() : '',
      mustChangePassword: true,
      createdBy: req.user._id,
    });

    const cleanSubjects = Array.isArray(assignedSubjects)
      ? assignedSubjects.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const cleanClasses = Array.isArray(assignedClasses)
      ? assignedClasses.map((c) => String(c).trim()).filter(Boolean)
      : [];

    const staffProfile = await StaffProfile.create({
      user: user._id,
      staffRole: role,
      employeeId: String(employeeId).trim(),
      fatherName: fatherName ? String(fatherName).trim() : '',
      cnic: cnic ? String(cnic).trim() : '',
      qualification: qualification ? String(qualification).trim() : '',
      designation: designation ? String(designation).trim() : '',
      assignedSubjects: cleanSubjects,
      assignedClasses: cleanClasses,
      address: address ? String(address).trim() : '',
      joiningDate: joiningDate || new Date().toISOString().slice(0, 10),
    });

    res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully.`,
      data: {
        user: {
          id: user._id,
          fullName: user.fullName,
          username: user.username,
          portalPassword: user.portalPassword,
          role: user.role,
          phone: user.phone,
          isActive: user.isActive,
          mustChangePassword: user.mustChangePassword,
        },
        profile: staffProfile,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateStaffAssignments = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || !['teacher', 'accountant'].includes(user.role)) {
      return res.status(404).json({
        success: false,
        message: 'Staff user not found.',
        code: 'STAFF_NOT_FOUND',
      });
    }

    const { assignedClasses, assignedSubjects } = req.body;
    const cleanClasses = Array.isArray(assignedClasses)
      ? Array.from(new Set(assignedClasses.map((c) => String(c).trim()).filter(Boolean)))
      : [];
    const cleanSubjects = Array.isArray(assignedSubjects)
      ? Array.from(new Set(assignedSubjects.map((s) => String(s).trim()).filter(Boolean)))
      : [];

    let staffProfile = await StaffProfile.findOne({ user: user._id });
    if (!staffProfile) {
      staffProfile = await StaffProfile.create({
        user: user._id,
        staffRole: user.role,
        employeeId: `EMP-${String(user._id).slice(-5).toUpperCase()}`,
        assignedClasses: cleanClasses,
        assignedSubjects: cleanSubjects,
      });
    } else {
      staffProfile.assignedClasses = cleanClasses;
      staffProfile.assignedSubjects = cleanSubjects;
      await staffProfile.save();
    }

    res.status(200).json({
      success: true,
      message: `Updated class & subject assignments for ${user.fullName}.`,
      data: staffProfile,
    });
  } catch (error) {
    next(error);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    const { role, search } = req.query;
    const filter = { role: { $ne: 'admin' } };

    if (role && ['teacher', 'student', 'accountant'].includes(role)) {
      filter.role = role;
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { username: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).select('-password');
    const staffProfiles = await StaffProfile.find({});
    const profileMap = new Map(staffProfiles.map((p) => [String(p.user), p]));

    const enriched = users.map((u) => ({
      ...u.toObject(),
      staffProfile: profileMap.get(String(u._id)) || null,
    }));

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

const resetUserPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
        code: 'WEAK_PASSWORD',
      });
    }

    const user = await User.findById(req.params.id).select('+password');
    if (!user || user.role === 'admin') {
      return res.status(404).json({
        success: false,
        message: 'Target user not found.',
        code: 'USER_NOT_FOUND',
      });
    }

    const plainNewPassword = String(newPassword);
    user.password = plainNewPassword;
    user.portalPassword = plainNewPassword;
    user.mustChangePassword = true;
    await user.save();

    res.status(200).json({
      success: true,
      message: `Password reset for ${user.username}.`,
      data: {
        id: user._id,
        username: user.username,
        portalPassword: user.portalPassword,
      },
    });
  } catch (error) {
    next(error);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') {
      return res.status(404).json({
        success: false,
        message: 'Target user not found.',
        code: 'USER_NOT_FOUND',
      });
    }

    user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `Account ${user.isActive ? 'activated' : 'deactivated'} for ${user.username}.`,
      data: { id: user._id, isActive: user.isActive },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createStaffAccount,
  updateStaffAssignments,
  getAllUsers,
  resetUserPassword,
  toggleUserStatus,
};