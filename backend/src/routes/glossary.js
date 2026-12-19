const express = require('express');
const glossaryController = require('../controllers/glossary.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/novels/:novelId/glossary', authenticate, glossaryController.listTerms);
router.post('/novels/:novelId/glossary', authenticate, glossaryController.createTerm);
router.post('/novels/:novelId/glossary/batch', authenticate, glossaryController.batchImport);
router.get('/glossary/:id', authenticate, glossaryController.getTerm);
router.put('/glossary/:id', authenticate, glossaryController.updateTerm);
router.delete('/glossary/:id', authenticate, glossaryController.deleteTerm);

module.exports = router;
