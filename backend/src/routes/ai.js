const express = require('express');
const aiController = require('../controllers/ai.controller');
const { authenticate, requireContributor } = require('../middleware/auth');

const router = express.Router();

router.get('/test-connection', authenticate, aiController.testConnection);
router.get('/local-status', authenticate, aiController.getLocalStatus);
router.get('/dataset/export', authenticate, aiController.exportDataset);
router.post('/quick-translate', authenticate, requireContributor, aiController.quickTranslate);

module.exports = router;
