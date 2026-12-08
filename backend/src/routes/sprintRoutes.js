const express = require('express');
const { body } = require('express-validator');
const sprintController = require('../controllers/sprintController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/errorHandler');
const { MANAGER_ROLES, SPRINT_STATES } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

router.get('/', sprintController.listSprints);
router.get('/:id/summary', sprintController.getSprintSummary);

router.post(
  '/',
  authorize(...MANAGER_ROLES),
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Sprint name is required'),
    body('startDate').notEmpty().withMessage('Start date is required'),
    body('endDate').notEmpty().withMessage('End date is required'),
    body('state').optional().isIn(SPRINT_STATES).withMessage('Invalid sprint state'),
    handleValidation,
  ],
  sprintController.createSprint
);

router.put('/:id', authorize(...MANAGER_ROLES), sprintController.updateSprint);
router.post('/:id/assign-tasks', authorize(...MANAGER_ROLES), sprintController.assignTasksToSprint);
router.post('/:id/close', authorize(...MANAGER_ROLES), sprintController.closeSprint);

module.exports = router;
