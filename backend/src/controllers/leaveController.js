const LeaveRequest = require('../models/LeaveRequest');
const StudentProfile = require('../models/StudentProfile');

// @desc    Student submits a leave application
// @route   POST /api/leaves
// @access  Private (student)
const createLeaveRequest = async (req, res, next) => {
  try {
    const { leaveType, fromDate, toDate, reason } = req.body;

    if (!fromDate || !toDate || !reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'From date, to date, and reason are required.',
      });
    }

    if (String(toDate) < String(fromDate)) {
      return res.status(400).json({
        success: false,
        message: 'To date cannot be earlier than from date.',
      });
    }

    const profile =
      (await StudentProfile.findOne({ user: req.user._id })) ||
      (req.user.username
        ? await StudentProfile.findOne({ 'officeUse.regNumber': req.user.username })
        : null);

    const regNumber =
      profile?.officeUse?.regNumber || profile?.regNumber || req.user.username || '';

    const leave = await LeaveRequest.create({
      studentUser: req.user._id,
      studentProfile: profile?._id || null,
      studentName: profile?.studentName || req.user.fullName || req.user.username,
      regNumber,
      wing: profile?.wing || '',
      programOrClass: profile?.programOrClass || '',
      section: profile?.section || '',
      leaveType: leaveType || 'Sick Leave',
      fromDate: String(fromDate).trim(),
      toDate: String(toDate).trim(),
      reason: String(reason).trim(),
      status: 'Pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully.',
      leave,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get leave requests (own leaves for students; all/filtered leaves for admin & teacher)
// @route   GET /api/leaves
// @access  Private
const getLeaveRequests = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.studentUser = req.user._id;
    } else if (req.query.status && req.query.status !== 'ALL') {
      filter.status = req.query.status;
    }

    const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      leaves,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject a leave application (admin / teacher)
// @route   PATCH /api/leaves/:id/status
// @access  Private (admin, teacher)
const updateLeaveStatus = async (req, res, next) => {
  try {
    const { status, reviewerNote } = req.body;
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid leave status.',
      });
    }

    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        success: false,
        message: 'Leave application not found.',
      });
    }

    leave.status = status;
    if (typeof reviewerNote === 'string') {
      leave.reviewerNote = reviewerNote.trim();
    }
    leave.reviewedBy = req.user._id;
    leave.reviewedByName = req.user.fullName || req.user.username;
    leave.reviewedAt = new Date();

    await leave.save();

    return res.status(200).json({
      success: true,
      message: `Leave application marked as ${status}.`,
      leave,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a pending leave application owned by student (or admin)
// @route   DELETE /api/leaves/:id
// @access  Private
const deleteLeaveRequest = async (req, res, next) => {
  try {
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        success: false,
        message: 'Leave application not found.',
      });
    }

    const isOwner = leave.studentUser.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this leave application.',
      });
    }

    if (req.user.role === 'student' && leave.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending leave applications can be withdrawn.',
      });
    }

    await leave.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Leave application removed.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createLeaveRequest,
  getLeaveRequests,
  updateLeaveStatus,
  deleteLeaveRequest,
};