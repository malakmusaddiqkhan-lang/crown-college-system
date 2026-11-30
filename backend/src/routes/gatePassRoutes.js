const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listGatePasses,
  createGatePass,
  markReturned,
  deleteGatePass,
} = require('../controllers/gatePassController');

router.use(protect, authorizeRoles('admin'));

router.get('/', listGatePasses);
router.post('/', createGatePass);
router.patch('/:id/return', markReturned);
router.delete('/:id', deleteGatePass);

module.exports = router;