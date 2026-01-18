const jwt = require('jsonwebtoken');
const logger = require('./logger');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!JWT_SECRET || JWT_SECRET === 'your-secret-key') {
  logger.warn('⚠️  Using default or missing JWT_SECRET. Please set a secure secret in production!');
}

/**
 * Generate JWT token for a user
 * @param {string} userId - User ID to encode in token
 * @returns {string} JWT token
 */
const generateToken = (userId) => {
  try {
    return jwt.sign({ userId }, JWT_SECRET, { 
      expiresIn: JWT_EXPIRES_IN,
      issuer: 'chat-backend'
    });
  } catch (error) {
    logger.error('Token generation error:', error);
    throw new Error('Failed to generate token');
  }
};

/**
 * Verify and decode JWT token
 * @param {string} token - JWT token to verify
 * @returns {object|null} Decoded token payload or null if invalid
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET, { issuer: 'chat-backend' });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      logger.debug('Token expired');
    } else if (error.name === 'JsonWebTokenError') {
      logger.debug('Invalid token');
    } else {
      logger.error('Token verification error:', error);
    }
    return null;
  }
};

module.exports = { generateToken, verifyToken };