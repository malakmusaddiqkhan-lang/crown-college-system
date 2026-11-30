const express = require('express');
const { loginUser, getMe, changeMyPassword } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', loginUser);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changeMyPassword);

module.exports = router;