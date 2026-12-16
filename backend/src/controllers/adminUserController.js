const User = require('../models/User');
const StaffProfile = require('../models/StaffProfile');

const NON_LOGIN_ROLES = new Set([
  'non_login',
  'staff_non_login',
  'non-login',
  'peon',
  'guard',
  'clerk',
  'class_4',
  'class 4',
  'class4',
]);

const isNonLoginStaffRequest = ({ role, hasPortalAccount, isNonLogin, designation }) => {
  if (hasPortalAccount === false || isNonLogin === true) return true;
  const r = String(role || '').trim().toLowerCase();
  const d = String(designation || '').trim().toLowerCase();
  return NON_LOGIN_ROLES.has(r) || (r === 'staff' && NON_LOGIN_ROLES.has(d));
};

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
      hasPortalAccount,
      isNonLogin,
    } = req.body;

    const nonLogin = isNonLoginStaffRequest({
      role,
      hasPortalAccount,
      isNonLogin,
      designation,
    });

    if (nonLogin) {
      const cleanName = fullName ? String(fullName).trim() : '';
      const rawRoleDesignation = String(role || '').trim();
      const cleanDesignation = designation
        ? String(designation).trim()
        : NON_LOGIN_ROLES.has(rawRoleDesignation.toLowerCase()) &&
          !['non_login', 'staff_non_login', 'non-login'].includes(rawRoleDesignation.toLowerCase())
        ? rawRoleDesignation
        : '';

      if (!cleanName || !cleanDesignation) {
        return res.status(400).json({
          success: false,
          message: 'Full name and designation are required for non-login staff.',
          code: 'MISSING_NON_LOGIN_STAFF_FIELDS',
        });
      }

      const generatedEmpId =
        employeeId && String(employeeId).trim()
          ? String(employeeId).trim()
          : `STF-${Date.now().toString().slice(-6)}`;

      const staffProfile = await StaffProfile.create({
        staffRole: 'staff_non_login',
        hasPortalAccount: false,
        fullName: cleanName,
        phone: phone ? String(phone).trim() : '',
        isActive: true,
        employeeId: generatedEmpId,
        fatherName: fatherName ? String(fatherName).trim() : '',
        cnic: cnic ? String(cnic).trim() : '',
        qualification: qualification ? String(qualification).trim() : '',
        designation: cleanDesignation,
        assignedSubjects: [],
        assignedClasses: [],
        address: address ? String(address).trim() : '',
        joiningDate: joiningDate || new Date().toISOString().slice(0, 10),
      });

      return res.status(201).json({
        success: true,
        message: `Non-login staff (${cleanDesignation}) added successfully.`,
        data: {
          user: null,
          profile: staffProfile,
        },
      });
    }

    if (!['teacher', 'accountant'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Staff role must be 'teacher', 'accountant', or a non-login staff role.",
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
      hasPortalAccount: true,
      fullName: String(fullName).trim(),
      phone: phone ? String(phone).trim() : '',
      isActive: true,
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
        hasPortalAccount: true,
        fullName: user.fullName,
        phone: user.phone || '',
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
    const q = search && String(search).trim() ? String(search).trim() : '';

    if (role && ['teacher', 'student', 'accountant'].includes(role)) {
      filter.role = role;
    }

    if (q) {
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { username: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
      ];
    }

    const includeUsers = !role || ['teacher', 'student', 'accountant'].includes(role);
    const users = includeUsers
      ? await User.find(filter).sort({ createdAt: -1 }).select('-password')
      : [];

    const staffProfiles = await StaffProfile.find({});
    const profileMap = new Map(
      staffProfiles.filter((p) => p.user).map((p) => [String(p.user), p])
    );

    const enriched = users.map((u) => ({
      ...u.toObject(),
      hasPortalAccount: true,
      isNonLoginStaff: false,
      staffProfile: profileMap.get(String(u._id)) || null,
    }));

    const includeNonLogin =
      !role || NON_LOGIN_ROLES.has(String(role).trim().toLowerCase());

    if (includeNonLogin) {
      const nonLoginFilter = {
        $or: [
          { hasPortalAccount: false },
          { staffRole: 'staff_non_login' },
          { user: null },
          { user: { $exists: false } },
        ],
      };
      if (q) {
        nonLoginFilter.$and = [
          {
            $or: [
              { fullName: { $regex: q, $options: 'i' } },
              { designation: { $regex: q, $options: 'i' } },
              { employeeId: { $regex: q, $options: 'i' } },
              { phone: { $regex: q, $options: 'i' } },
            ],
          },
        ];
      }

      const nonLoginProfiles = await StaffProfile.find(nonLoginFilter).sort({ createdAt: -1 });
      nonLoginProfiles.forEach((p) => {
        enriched.push({
          _id: p._id,
          staffProfileId: p._id,
          fullName: p.fullName || p.employeeId || 'Non-Login Staff',
          username: '',
          role: 'staff_non_login',
          designation: p.designation || '',
          employeeId: p.employeeId || '',
          phone: p.phone || '',
          cnic: p.cnic || '',
          isActive: p.isActive !== undefined ? p.isActive : true,
          hasPortalAccount: false,
          isNonLoginStaff: true,
          createdAt: p.createdAt,
          staffProfile: p.toObject(),
        });
      });
    }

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
    if (user) {
      if (user.role === 'admin') {
        return res.status(404).json({
          success: false,
          message: 'Target user not found.',
          code: 'USER_NOT_FOUND',
        });
      }

      user.isActive =
        typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
      await user.save();

      return res.status(200).json({
        success: true,
        message: `Account ${user.isActive ? 'activated' : 'deactivated'} for ${user.username}.`,
        data: { id: user._id, isActive: user.isActive },
      });
    }

    const nonLoginProfile = await StaffProfile.findById(req.params.id);
    if (!nonLoginProfile) {
      return res.status(404).json({
        success: false,
        message: 'Target staff record not found.',
        code: 'STAFF_NOT_FOUND',
      });
    }

    nonLoginProfile.isActive =
      typeof req.body.isActive === 'boolean'
        ? req.body.isActive
        : !(nonLoginProfile.isActive !== false);
    await nonLoginProfile.save();

    return res.status(200).json({
      success: true,
      message: `Staff status ${nonLoginProfile.isActive ? 'activated' : 'deactivated'} for ${
        nonLoginProfile.fullName || nonLoginProfile.employeeId
      }.`,
      data: { id: nonLoginProfile._id, isActive: nonLoginProfile.isActive },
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
