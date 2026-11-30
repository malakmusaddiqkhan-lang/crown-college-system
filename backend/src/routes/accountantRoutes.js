const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getOverview,
  listStudentsForBilling,
  listChallans,
  createChallans,
  recordChallanPayment,
  deleteChallan,
  listExpenses,
  createExpense,
  deleteExpense,
  getSalariesRoster,
  upsertSalaryRecord,
} = require('../controllers/accountantController');

router.use(protect, authorizeRoles('accountant', 'admin'));

router.get('/overview', getOverview);
router.get('/students', listStudentsForBilling);

router.get('/challans', listChallans);
router.post('/challans', createChallans);
router.post('/challans/:id/pay', recordChallanPayment);
router.delete('/challans/:id', deleteChallan);

router.get('/expenses', listExpenses);
router.post('/expenses', createExpense);
router.delete('/expenses/:id', deleteExpense);

router.get('/salaries', getSalariesRoster);
router.put('/salaries', upsertSalaryRecord);

module.exports = router;