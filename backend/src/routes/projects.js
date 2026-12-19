const express = require('express');
const projectController = require('../controllers/project.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, projectController.listProjects);
router.get('/:id/dashboard', authenticate, projectController.getProjectDashboard);
router.patch('/:id/settings', authenticate, projectController.updateSettings);
router.post('/:id/members', authenticate, projectController.addMember);
router.patch('/:id/members/:memberId', authenticate, projectController.updateMemberRole);
router.delete('/:id/members/:memberId', authenticate, projectController.removeMember);

module.exports = router;
