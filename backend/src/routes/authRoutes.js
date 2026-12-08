const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { handleValidation } = require('../middleware/errorHandler');
const { ALL_ROLES } = require('../config/constants');

const router = express.Router();

const signupValidation = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters'),
  body('email').trim().isEmail().withMessage('Please provide a valid email address'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(ALL_ROLES).withMessage('Invalid role selected'),
  handleValidation,
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('Please provide a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidation,
];

router.post('/signup', authLimiter, signupValidation, authController.signup);
router.post('/register', authLimiter, signupValidation, authController.signup);
router.post('/login', authLimiter, loginValidation, authController.login);

router.get('/me', authenticate, authController.getMe);
router.post('/logout', authenticate, authController.logout);
router.get('/sessions', authenticate, authController.getSessions);
router.get('/users', authenticate, authController.listUsers);

module.exports = router;
