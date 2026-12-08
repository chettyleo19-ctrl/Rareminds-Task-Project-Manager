const express = require('express');
const { body } = require('express-validator');
const bugController = require('../controllers/bugController');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/errorHandler');
const { BUG_SEVERITIES, BUG_STATUSES, ENVIRONMENTS, PRIORITIES } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

router.get('/', bugController.listBugs);

router.post(
  '/',
  [
    body('title').trim().isLength({ min: 3 }).withMessage('Bug summary is required'),
    body('reproductionSteps').trim().notEmpty().withMessage('Reproduction steps are required'),
    body('expectedResult').trim().notEmpty().withMessage('Expected result is required'),
    body('actualResult').trim().notEmpty().withMessage('Actual result is required'),
    body('severity').optional().isIn(BUG_SEVERITIES).withMessage('Invalid severity'),
    body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
    body('environment').optional().isIn(ENVIRONMENTS).withMessage('Invalid environment'),
    handleValidation,
  ],
  bugController.createBug
);

router.patch(
  '/:id/status',
  [
    body('status').optional().isIn(BUG_STATUSES).withMessage('Invalid bug status'),
    handleValidation,
  ],
  bugController.updateBugStatus
);

module.exports = router;
