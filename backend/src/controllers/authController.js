const User = require('../models/User');
const generateToken = require('../utils/generateToken');

const loginUser = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username/ID and password are required.',
        code: 'MISSING_CREDENTIALS',
      });
    }

    const exactUsername = String(username).trim();
    let user = await User.findOne({ username: exactUsername }).select('+password');

    if (!user) {
      const escaped = exactUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      user = await User.findOne({
        username: { $regex: `^${escaped}$`, $options: 'i' },
      }).select('+password');
    }

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/ID or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive. Please contact Crown College Admin.',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    next(error);
  }
};

const changeMyPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, fullName, email, phone } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
        code: 'MISSING_PASSWORD_FIELDS',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
        code: 'WEAK_PASSWORD',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.matchPassword(currentPassword))) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
        code: 'WRONG_CURRENT_PASSWORD',
      });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    if (fullName) user.fullName = String(fullName).trim();
    if (email !== undefined) user.email = String(email).trim().toLowerCase();
    if (phone !== undefined) user.phone = String(phone).trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      user: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { loginUser, getMe, changeMyPassword };