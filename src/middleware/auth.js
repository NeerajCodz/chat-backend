const { verifyToken } = require('../utils/jwt');
const supabase = require('../config/supabase');
const ErrorCodes = require('../utils/errorCodes');
const logger = require('../utils/logger');

/**
 * Authentication middleware
 * Verifies JWT token and attaches user to request
 */
const authenticateToken = async (req, res, next) => {
  try {
    let token;

    // Check Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader) {
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
      } else {
        token = authHeader;
      }
    }

    // Check query params if no token in header
    if (!token && req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(ErrorCodes.NO_TOKEN.status).json({
        success: false,
        error: {
          message: 'Access token required',
          code: ErrorCodes.NO_TOKEN.code
        }
      });
    }

    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(ErrorCodes.INVALID_TOKEN.status).json({
        success: false,
        error: {
          message: 'Invalid or expired token',
          code: ErrorCodes.INVALID_TOKEN.code
        }
      });
    }

    // Fetch user from Supabase
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, full_name')
      .eq('id', decoded.userId)
      .single();

    if (error || !user) {
      return res.status(ErrorCodes.USER_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'User not found',
          code: ErrorCodes.USER_NOT_FOUND.code
        }
      });
    }

    req.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name
    };

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    return res.status(ErrorCodes.AUTH_ERROR.status).json({
      success: false,
      error: {
        message: 'Authentication error',
        code: ErrorCodes.AUTH_ERROR.code
      }
    });
  }
};

module.exports = authenticateToken;