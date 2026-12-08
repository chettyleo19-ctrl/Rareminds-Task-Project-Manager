const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const { ALL_ROLES, ROLES } = require('../config/constants');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { getJwtSecret } = require('../middleware/auth');

const AVATAR_COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed'];

const parseExpiryMs = (expiresIn) => {
  if (typeof expiresIn === 'number') return expiresIn * 1000;
  const match = String(expiresIn || '7d').match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const val = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * multipliers[unit];
};

const issueSessionToken = async (user, req) => {
  const tokenId = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const expiresAt = new Date(Date.now() + parseExpiryMs(expiresIn));

  await Session.create({
    user: user._id,
    tokenId,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
    expiresAt,
  });

  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      jti: tokenId,
    },
    getJwtSecret(),
    { expiresIn }
  );

  return { token, expiresAt };
};

const signup = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const normalizedEmail = String(email).toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const chosenRole = role && ALL_ROLES.includes(role) ? role : ROLES.USER;
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: chosenRole,
    avatarColor,
    lastLoginAt: new Date(),
  });

  const { token, expiresAt } = await issueSessionToken(user, req);

  res.status(201).json({
    message: 'Account created successfully',
    user,
    token,
    expiresAt,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email).toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('This user account is deactivated.', 403);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { token, expiresAt } = await issueSessionToken(user, req);

  res.json({
    message: 'Logged in successfully',
    user: user.toJSON(),
    token,
    expiresAt,
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

const logout = asyncHandler(async (req, res) => {
  if (req.tokenId) {
    await Session.updateOne({ tokenId: req.tokenId }, { $set: { isRevoked: true } });
  }
  res.json({ message: 'Logged out successfully' });
});

const getSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({
    user: req.user._id,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
  res.json({ sessions });
});

const listUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const filter = { isActive: true };
  if (role) filter.role = role;

  const users = await User.find(filter)
    .select('_id name email role avatarColor lastLoginAt createdAt')
    .sort({ name: 1 });
  res.json({ users });
});

module.exports = {
  signup,
  login,
  getMe,
  logout,
  getSessions,
  listUsers,
};
