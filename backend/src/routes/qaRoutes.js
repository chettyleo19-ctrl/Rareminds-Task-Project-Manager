const express = require('express');
const { body } = require('express-validator');
const qaController = require('../controllers/qaController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/errorHandler');
const { ROLES, MANAGER_ROLES, TEST_RUN_STATUSES, ENVIRONMENTS, PRIORITIES } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

const QA_OR_MANAGER = [ROLES.QA_TESTER, ...MANAGER_ROLES];

router.get('/queue', qaController.getQaWorkQueue);
router.get('/metrics', qaController.getQaMetrics);

router.get('/test-cases', qaController.listTestCases);
router.post(
  '/test-cases',
  authorize(...QA_OR_MANAGER),
  [
    body('requirement').notEmpty().withMessage('Requirement is required'),
    body('expectedResult').trim().notEmpty().withMessage('Expected result is required'),
    body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
    handleValidation,
  ],
  qaController.createTestCase
);
router.put('/test-cases/:id', authorize(...QA_OR_MANAGER), qaController.updateTestCase);

router.get('/test-runs', qaController.listTestRuns);
router.post(
  '/test-runs',
  authorize(...QA_OR_MANAGER),
  [
    body('testCase').notEmpty().withMessage('Test case is required'),
    body('status').isIn(TEST_RUN_STATUSES).withMessage('Invalid test run status'),
    body('environment').optional().isIn(ENVIRONMENTS).withMessage('Invalid environment'),
    handleValidation,
  ],
  qaController.executeTestRun
);

router.get('/signoffs', qaController.listReleaseSignOffs);
router.post('/tasks/:taskId/signoff', authorize(...QA_OR_MANAGER), qaController.signOffTask);

module.exports = router;
