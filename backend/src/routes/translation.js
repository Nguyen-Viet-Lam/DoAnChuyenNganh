const express = require('express');
const translationController = require('../controllers/translation.controller');
const { authenticate, requireContributor } = require('../middleware/auth');

const router = express.Router();

router.get('/translation/styles', translationController.getStyles);
router.get('/translation/usage', authenticate, translationController.getUsage);
router.get('/translation/capabilities', authenticate, translationController.getCapabilities);
router.get('/chapters/:id/segments', authenticate, translationController.getChapterSegments);
router.post('/chapters/:id/translate', authenticate, requireContributor, translationController.translateChapter);
router.post('/segments/:id/retranslate', authenticate, requireContributor, translationController.retranslateSegment);

module.exports = router;
