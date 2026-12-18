const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');

const BCRYPT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  return { user: user.toPublic(), token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for unknown email and wrong password, so accounts can't be probed.
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) {
    throw new AppError(401, 'Invalid email or password');
  }
  return { user: user.toPublic(), token: signToken(user) };
}

async function getById(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'User not found');
  return user.toPublic();
}

module.exports = { register, login, getById, signToken, BCRYPT_ROUNDS };
