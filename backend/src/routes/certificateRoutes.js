const express = require('express');
const router = express.Router();
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  listCertificates,
  createCertificate,
  deleteCertificate,
} = require('../controllers/certificateController');

router.use(protect, authorizeRoles('admin'));

router.get('/', listCertificates);
router.post('/', createCertificate);
router.delete('/:id', deleteCertificate);

module.exports = router;