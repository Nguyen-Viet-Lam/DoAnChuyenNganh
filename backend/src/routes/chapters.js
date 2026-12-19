const express = require('express');
const chapterController = require('../controllers/chapter.controller');
const { authenticate, requireContributor } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

router.get('/novels/:novelId/chapters', authenticate, chapterController.listChapters);
router.patch('/novels/:novelId/chapters/:id/move', authenticate, chapterController.moveChapter);
router.get('/chapters/:id', authenticate, chapterController.getChapter);
router.post('/novels/:novelId/chapters', authenticate, requireContributor, chapterController.createChapter);
router.put('/chapters/:id', authenticate, requireContributor, chapterController.updateChapter);
router.patch('/chapters/:id/publication', authenticate, chapterController.updatePublication);
router.delete('/chapters/:id', authenticate, chapterController.deleteChapter);

module.exports = router;
