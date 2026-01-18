const rateLimit = require('express-rate-limit');
const ErrorCodes = require('../utils/errorCodes');

// General API rate limiter
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      message: 'Too many requests from this IP, please try again later',
      code: ErrorCodes.RATE_LIMIT_EXCEEDED.code
    }
  },
  handler: (req, res) => {
    res.status(ErrorCodes.RATE_LIMIT_EXCEEDED.status).json({
      success: false,
      error: {
        message: 'Too many requests, please try again later',
        code: ErrorCodes.RATE_LIMIT_EXCEEDED.code,
        retryAfter: req.rateLimit.resetTime
      }
    });
  }
});

// Authentication endpoints rate limiter (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(ErrorCodes.AUTH_RATE_LIMIT_EXCEEDED.status).json({
      success: false,
      error: {
        message: 'Too many authentication attempts, please try again later',
        code: ErrorCodes.AUTH_RATE_LIMIT_EXCEEDED.code,
        retryAfter: req.rateLimit.resetTime
      }
    });
  }
});

// Message sending rate limiter
const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(ErrorCodes.MESSAGE_RATE_LIMIT_EXCEEDED.status).json({
      success: false,
      error: {
        message: 'Too many messages sent, please slow down',
        code: ErrorCodes.MESSAGE_RATE_LIMIT_EXCEEDED.code,
        retryAfter: req.rateLimit.resetTime
      }
    });
  }
});

module.exports = { 
  generalLimiter, 
  authLimiter, 
  messageLimiter 
};