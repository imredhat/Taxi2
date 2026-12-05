const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/adminDashboardController');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

// All admin dashboard routes require admin role
router.use(verifyToken, verifyAdmin);

// Dashboard stats endpoint
router.get('/api/admin/dashboard/stats', ctrl.getDashboardStats);

module.exports = router;