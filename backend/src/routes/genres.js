const express = require('express');
const genreController = require('../controllers/genre.controller');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', genreController.getAll);
router.post('/', authenticate, requireAdmin, genreController.create);

module.exports = router;
