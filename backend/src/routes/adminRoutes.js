const express = require('express');
const {
  createStaffAccount,
  updateStaffAssignments,
  getAllUsers,
  resetUserPassword,
  toggleUserStatus,
} = require('../controllers/adminUserController');
const {
  enrollStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  getAdminOverview,
} = require('../controllers/adminStudentController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/overview', getAdminOverview);

router.post('/staff', createStaffAccount);
router.patch('/staff/:id/assignments', updateStaffAssignments);
router.get('/users', getAllUsers);
router.patch('/users/:id/reset-password', resetUserPassword);
router.patch('/users/:id/status', toggleUserStatus);

router.post('/students', enrollStudent);
router.get('/students', getStudents);
router.get('/students/:id', getStudentById);
router.put('/students/:id', updateStudent);
router.patch('/students/:id', updateStudent);
router.delete('/students/:id', deleteStudent);

module.exports = router;