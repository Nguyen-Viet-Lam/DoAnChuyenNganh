const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/me', dashboardController.getMyDashboard);
router.get('/admin', requireAdmin, dashboardController.getAdminDashboard);

module.exports = router;
