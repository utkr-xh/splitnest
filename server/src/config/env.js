require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const env = {
  NODE_ENV,
  isProduction,
  isTest: NODE_ENV === 'test',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || '',
  // Run on an in-memory MongoDB when asked to, or when no URI is configured outside production.
  USE_MEMORY_DB: process.env.USE_MEMORY_DB === 'true' || (!process.env.MONGO_URI && !isProduction),
  JWT_SECRET: process.env.JWT_SECRET || (isProduction ? '' : 'dev-only-insecure-secret'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
};

if (isProduction && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}
if (isProduction && !env.MONGO_URI) {
  throw new Error('MONGO_URI must be set in production');
}

module.exports = env;
