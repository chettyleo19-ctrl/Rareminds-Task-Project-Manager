const express = require('express');
const { body } = require('express-validator');
const projectController = require('../controllers/projectController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/errorHandler');
const { MANAGER_ROLES, REQUIREMENT_STATUSES, PRIORITIES } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

// Projects
router.get('/projects', projectController.listProjects);
router.post(
  '/projects',
  authorize(...MANAGER_ROLES),
  [body('name').trim().isLength({ min: 2 }).withMessage('Project name is required'), handleValidation],
  projectController.createProject
);

// Requirements & Traceability
router.get('/requirements', projectController.listRequirements);
router.get('/requirements/traceability', projectController.getTraceabilityMatrix);
router.post(
  '/requirements',
  authorize(...MANAGER_ROLES),
  [
    body('project').notEmpty().withMessage('Project is required'),
    body('title').trim().isLength({ min: 2 }).withMessage('Requirement title is required'),
    body('description').trim().notEmpty().withMessage('Requirement description is required'),
    body('status').optional().isIn(REQUIREMENT_STATUSES).withMessage('Invalid requirement status'),
    body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
    handleValidation,
  ],
  projectController.createRequirement
);
router.put('/requirements/:id', authorize(...MANAGER_ROLES), projectController.updateRequirement);

module.exports = router;
