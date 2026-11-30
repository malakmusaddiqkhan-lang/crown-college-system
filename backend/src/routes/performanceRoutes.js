const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listPerformanceData,
  createPerformanceRecord,
  deletePerformanceRecord,
} = require('../controllers/performanceController');

router.use(protect, authorizeRoles('admin'));

router.get('/', listPerformanceData);
router.post('/', createPerformanceRecord);
router.delete('/:id', deletePerformanceRecord);

module.exports = router;