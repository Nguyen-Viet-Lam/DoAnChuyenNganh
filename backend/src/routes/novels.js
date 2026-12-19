const express = require('express');
const novelController = require('../controllers/novel.controller');
const { authenticate, requireContributor } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, novelController.listNovels);
router.get('/:id', authenticate, novelController.getNovel);
router.post('/', authenticate, requireContributor, novelController.createNovel);
router.put('/:id', authenticate, novelController.updateNovel);
router.delete('/:id', authenticate, novelController.deleteNovel);

module.exports = router;
