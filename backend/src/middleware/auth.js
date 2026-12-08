const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');

const getJwtSecret = () => process.env.JWT_SECRET || 'ctm_dev_super_secret_jwt_key_change_in_production';

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Missing Bearer token.' });
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, getJwtSecret());

    if (decoded.jti) {
      const session = await Session.findOne({ tokenId: decoded.jti });
      if (!session || session.isRevoked || session.expiresAt < new Date()) {
        return res.status(401).json({ message: 'Session expired or revoked. Please log in again.' });
      }
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'User account not found or inactive.' });
    }

    req.user = user;
    req.tokenId = decoded.jti;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
};

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Forbidden: Role '${req.user.role}' is not authorized to perform this action.`,
    });
  }
  return next();
};

module.exports = { authenticate, authorize, getJwtSecret };
