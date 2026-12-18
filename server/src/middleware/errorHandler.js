const { ZodError } = require('zod');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { AppError, CODE_BY_STATUS } = require('../utils/AppError');

/** Convert any thrown error into { status, message, details }. */
function normalize(err) {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message, details: err.details };
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || '_',
      message: issue.message,
    }));
    return { status: 422, message: details[0]?.message || 'Validation failed', details };
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return { status: 422, message: details[0]?.message || 'Validation failed', details };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid ${err.path}` };
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return { status: 409, message: `That ${field} is already in use` };
  }
  if (err instanceof jwt.TokenExpiredError) {
    return { status: 401, message: 'Your session has expired, please log in again' };
  }
  if (err instanceof jwt.JsonWebTokenError) {
    return { status: 401, message: 'Invalid authentication token' };
  }
  if (err && err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Request body is not valid JSON' };
  }
  if (err && err.type === 'entity.too.large') {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
  }
  return { status: 500, message: 'Something went wrong on our side' };
}

// Express recognises error handlers by their 4 arguments, so `next` must stay.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { status, code, message, details } = normalize(err);

  if (status >= 500 && !env.isTest) {
    console.error('[error]', req.method, req.originalUrl, err);
  }

  res.status(status).json({
    success: false,
    error: {
      code: code || CODE_BY_STATUS[status] || 'ERROR',
      message,
      ...(details ? { details } : {}),
      ...(status >= 500 && !env.isProduction ? { stack: err.stack } : {}),
    },
  });
}

function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` },
  });
}

module.exports = { errorHandler, notFound };
