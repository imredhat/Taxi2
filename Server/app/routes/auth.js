const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

router.post('/api/login', authController.login);
router.post('/api/logout', verifyToken, authController.logout);
router.get('/api/auth/check-session', verifyToken, authController.checkSession);

module.exports = router;
