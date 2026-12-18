const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');

/**
 * Require a valid `Authorization: Bearer <jwt>` header.
 * Sets req.user = { id, name, email }.
 */
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Please log in to continue');
  }

  // jwt errors (expired, malformed) are mapped to 401 by the error handler.
  const payload = jwt.verify(token, env.JWT_SECRET);
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'This account no longer exists');
  }

  req.user = { id: String(user._id), name: user.name, email: user.email };
  next();
}

module.exports = requireAuth;
