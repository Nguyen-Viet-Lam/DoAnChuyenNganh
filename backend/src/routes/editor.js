const express = require('express');
const editorController = require('../controllers/editor.controller');
const { authenticate, requireContributor } = require('../middleware/auth');

const router = express.Router();

router.get('/chapters/:id/editor', authenticate, requireContributor, editorController.getChapterEditor);
router.put('/segments/:id', authenticate, requireContributor, editorController.updateSegment);
router.put('/segments/:id/toggle-review', authenticate, requireContributor, editorController.toggleSegmentReview);
router.post('/chapters/:id/complete-review', authenticate, requireContributor, editorController.completeChapterReview);

module.exports = router;
