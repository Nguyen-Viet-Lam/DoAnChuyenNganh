const express = require('express');
const readingController = require('../controllers/reading.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', readingController.listProgress);
router.get('/:novelId', readingController.getNovelProgress);
router.put('/:novelId', readingController.saveNovelProgress);

module.exports = router;
