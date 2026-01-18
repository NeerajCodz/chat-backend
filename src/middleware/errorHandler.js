const logger = require('../utils/logger');
const ErrorCodes = require('../utils/errorCodes');

/**
 * Global error handling middleware
 */
const errorHandler = (err, req, res, next) => {
  // Log error
  logger.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Supabase/PostgreSQL errors
  if (err.code === '23505') { // Unique violation
    return res.status(409).json({
      success: false,
      error: {
        message: 'Duplicate entry - record already exists',
        code: 'DUPLICATE_ENTRY'
      }
    });
  }

  if (err.code === '23503') { // Foreign key violation
    return res.status(400).json({
      success: false,
      error: {
        message: 'Referenced record does not exist',
        code: 'FOREIGN_KEY_VIOLATION'
      }
    });
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    return res.status(ErrorCodes.VALIDATION_ERROR.status).json({
      success: false,
      error: {
        message: err.message,
        code: ErrorCodes.VALIDATION_ERROR.code
      }
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(ErrorCodes.INVALID_TOKEN.status).json({
      success: false,
      error: {
        message: 'Invalid token',
        code: ErrorCodes.INVALID_TOKEN.code
      }
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(ErrorCodes.TOKEN_EXPIRED.status).json({
      success: false,
      error: {
        message: 'Token expired',
        code: ErrorCodes.TOKEN_EXPIRED.code
      }
    });
  }

  // Unauthorized errors
  if (err.name === 'UnauthorizedError') {
    return res.status(ErrorCodes.UNAUTHORIZED.status).json({
      success: false,
      error: {
        message: 'Unauthorized access',
        code: ErrorCodes.UNAUTHORIZED.code
      }
    });
  }

  // Default error response
  const statusCode = err.status || err.statusCode || 500;
  const errorCode = err.code || ErrorCodes.INTERNAL_ERROR.code;
  const message = process.env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal server error'
    : err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code: errorCode
    }
  });
};

module.exports = errorHandler;