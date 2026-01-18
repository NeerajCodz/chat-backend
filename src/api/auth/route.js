const express = require('express');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const uuidv4 = randomUUID;
const supabase = require('../../config/supabase');
const { generateToken } = require('../../utils/jwt');
const { registerSchema, loginSchema } = require('../../utils/validators');
const { authLimiter } = require('../../middleware/rateLimiter');
const ErrorCodes = require('../../utils/errorCodes');
const logger = require('../../utils/logger');

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(ErrorCodes.VALIDATION_ERROR.status).json({
        success: false,
        error: {
          message: error.details[0].message,
          code: ErrorCodes.VALIDATION_ERROR.code,
          field: error.details[0].path[0]
        }
      });
    }

    const { username, email, password, fullName } = value;

    // Check if user already exists
    const { data: existingUsers } = await supabase
      .from('users')
      .select('id, email, username')
      .or(`email.eq.${email.toLowerCase()},username.eq.${username.toLowerCase()}`);

    if (existingUsers && existingUsers.length > 0) {
      const existingUser = existingUsers[0];
      const field = existingUser.email === email.toLowerCase() ? 'email' : 'username';
      return res.status(ErrorCodes.USER_EXISTS.status).json({
        success: false,
        error: {
          message: `User with this ${field} already exists`,
          code: field === 'email' ? ErrorCodes.EMAIL_TAKEN.code : ErrorCodes.USERNAME_TAKEN.code,
          field
        }
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const userId = uuidv4();
    const { data: user, error: insertError } = await supabase
      .from('users')
      .insert([{
        id: userId,
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        password: hashedPassword,
        full_name: fullName,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }])
      .select('id, username, email, full_name, created_at')
      .single();

    if (insertError) {
      logger.error('User creation error:', insertError);
      throw insertError;
    }

    // Generate JWT token
    const token = generateToken(user.id);

    logger.info(`New user registered: ${user.id} (${user.email})`);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.full_name,
          createdAt: user.created_at
        },
        token
      },
      message: 'User registered successfully'
    });
  } catch (error) {
    logger.error('Registration error:', error);
    next(error);
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and get token
 * @access  Public
 */
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(ErrorCodes.VALIDATION_ERROR.status).json({
        success: false,
        error: {
          message: error.details[0].message,
          code: ErrorCodes.VALIDATION_ERROR.code,
          field: error.details[0].path[0]
        }
      });
    }

    const { email, password } = value;

    // Find user
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase())
      .single();

    if (fetchError || !user) {
      return res.status(ErrorCodes.INVALID_CREDENTIALS.status).json({
        success: false,
        error: {
          message: 'Invalid email or password',
          code: ErrorCodes.INVALID_CREDENTIALS.code
        }
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(ErrorCodes.INVALID_CREDENTIALS.status).json({
        success: false,
        error: {
          message: 'Invalid email or password',
          code: ErrorCodes.INVALID_CREDENTIALS.code
        }
      });
    }

    // Generate JWT token
    const token = generateToken(user.id);

    logger.info(`User logged in: ${user.id} (${user.email})`);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.full_name
        },
        token
      },
      message: 'Login successful'
    });
  } catch (error) {
    logger.error('Login error:', error);
    next(error);
  }
});

module.exports = router;