const express = require('express');
const { body } = require('express-validator');
const taskController = require('../controllers/taskController');
const { authenticate, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/errorHandler');
const { ALL_TASK_STATUSES, MANAGER_ROLES, PRIORITIES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/export/csv', taskController.exportTasksCsv);
router.get('/', taskController.listTasks);
router.get('/:id', taskController.getTaskById);

router.post(
  '/',
  authorize(...MANAGER_ROLES),
  [
    body('title').trim().isLength({ min: 2, max: 200 }).withMessage('Task title is required (2-200 chars)'),
    body('status').optional().isIn(ALL_TASK_STATUSES).withMessage('Invalid task status'),
    body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
    handleValidation,
  ],
  taskController.createTask
);

router.put(
  '/:id',
  authorize(...MANAGER_ROLES),
  [
    body('title').optional().trim().isLength({ min: 2, max: 200 }).withMessage('Task title must be 2-200 chars'),
    body('status').optional().isIn(ALL_TASK_STATUSES).withMessage('Invalid task status'),
    body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
    handleValidation,
  ],
  taskController.updateTask
);

router.patch(
  '/:id/status',
  [
    body('status').isIn(ALL_TASK_STATUSES).withMessage('Valid task status is required'),
    handleValidation,
  ],
  taskController.updateTaskStatus
);

router.delete('/:id', authorize(...MANAGER_ROLES), taskController.deleteTask);

router.post(
  '/:id/comments',
  [body('text').trim().notEmpty().withMessage('Comment text is required'), handleValidation],
  taskController.addComment
);

router.post(
  '/:id/worklogs',
  [body('hours').isFloat({ gt: 0 }).withMessage('Hours must be greater than 0'), handleValidation],
  taskController.addWorkLog
);

router.post(
  '/:id/blockers',
  [body('title').trim().notEmpty().withMessage('Blocker title is required'), handleValidation],
  taskController.addBlocker
);

router.patch('/:id/blockers/:blockerId/resolve', taskController.resolveBlocker);
router.patch('/:id/dev-links', taskController.updateDevLinks);
router.post(
  '/:id/attachments',
  [
    body('name').trim().notEmpty().withMessage('Attachment name is required'),
    body('url').trim().notEmpty().withMessage('Attachment URL is required'),
    handleValidation,
  ],
  taskController.addAttachment
);

module.exports = router;
