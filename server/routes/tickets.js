const express = require('express');
const { protect } = require('../middleware/auth');
const { downloadTicket, downloadCertificate } = require('../controllers/ticketController');

const router = express.Router();
router.get('/:id/download', protect, downloadTicket);
router.get('/:id/certificate', protect, downloadCertificate);
module.exports = router;