const express = require('express');
const adminController = require('../controllers/admin.controller');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/users', adminController.getUsers);
router.patch('/users/:id/lock', adminController.updateUserLock);
router.patch('/novels/:id/suspension', adminController.updateNovelSuspension);
router.get('/moderation-logs', adminController.getModerationLogs);

module.exports = router;
