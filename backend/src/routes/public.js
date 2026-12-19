const express = require('express');
const publicController = require('../controllers/public.controller');

const router = express.Router();

router.get('/novels', publicController.listNovels);
router.get('/novels/:id', publicController.getNovelDetail);
router.get('/chapters/:id', publicController.getChapterContent);

module.exports = router;
