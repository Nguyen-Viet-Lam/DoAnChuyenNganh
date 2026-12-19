const express = require('express');
const qaController = require('../controllers/qa.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/chapters/:id/qa', authenticate, qaController.getChapterQa);
router.post('/chapters/:id/qa/run', authenticate, qaController.runChapterQa);
router.put('/qa-issues/:id/ignore', authenticate, qaController.ignoreIssue);
router.put('/qa-issues/:id/restore', authenticate, qaController.restoreIssue);

module.exports = router;
