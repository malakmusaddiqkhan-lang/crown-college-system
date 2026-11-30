const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listStudentsForDmc,
  listDmcRecords,
  createDmcRecord,
  deleteDmcRecord,
} = require('../controllers/dmcController');

router.use(protect, authorizeRoles('admin'));

router.get('/students', listStudentsForDmc);
router.get('/records', listDmcRecords);
router.post('/records', createDmcRecord);
router.delete('/records/:id', deleteDmcRecord);

module.exports = router;