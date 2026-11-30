const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listOmrPapers,
  createOmrPaper,
  updateAnswerKey,
  checkStudentOmr,
  deleteOmrPaper,
} = require('../controllers/omrController');

router.use(protect, authorizeRoles('admin'));

router.get('/papers', listOmrPapers);
router.post('/papers', createOmrPaper);
router.put('/papers/:id/answer-key', updateAnswerKey);
router.post('/papers/:id/check', checkStudentOmr);
router.delete('/papers/:id', deleteOmrPaper);

module.exports = router;