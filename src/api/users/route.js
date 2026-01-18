const express = require('express');
const supabase = require('../../config/supabase');
const authenticateToken = require('../../middleware/auth');
const { updateUserSchema } = require('../../utils/validators');
const ErrorCodes = require('../../utils/errorCodes');
const logger = require('../../utils/logger');

const router = express.Router();

/**
 * @route   GET /api/users/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, full_name, bio, created_at, updated_at')
      .eq('id', req.user.id)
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

    res.json({ 
      success: true, 
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.full_name,
        bio: user.bio,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      }
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    next(error);
  }
});

/**
 * @route   PUT /api/users/me
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/me', authenticateToken, async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = updateUserSchema.validate(req.body);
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

    // Prepare update object
    const updateData = {
      updated_at: new Date().toISOString()
    };

    if (value.fullName) updateData.full_name = value.fullName;
    if (value.bio !== undefined) updateData.bio = value.bio;

    // Update user
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', req.user.id)
      .select('id, username, email, full_name, bio, updated_at')
      .single();

    if (updateError) {
      logger.error('Update user error:', updateError);
      throw updateError;
    }

    logger.info(`User updated profile: ${req.user.id}`);

    res.json({ 
      success: true, 
      data: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        fullName: updatedUser.full_name,
        bio: updatedUser.bio,
        updatedAt: updatedUser.updated_at
      },
      message: 'Profile updated successfully'
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/users/search?q=query
 * @desc    Search for users
 * @access  Private
 */
router.get('/search', authenticateToken, async (req, res, next) => {
  try {
    const { q } = req.query;

    if (!q || q.trim().length === 0) {
      return res.status(ErrorCodes.MISSING_QUERY.status).json({
        success: false,
        error: { 
          message: 'Search query parameter "q" is required', 
          code: ErrorCodes.MISSING_QUERY.code 
        }
      });
    }

    if (q.length < 2) {
      return res.status(ErrorCodes.VALIDATION_ERROR.status).json({
        success: false,
        error: {
          message: 'Search query must be at least 2 characters long',
          code: ErrorCodes.VALIDATION_ERROR.code
        }
      });
    }

    // Search users (Supabase uses ilike for case-insensitive search)
    const { data: users, error } = await supabase
      .from('users')
      .select('id, username, full_name, bio')
      .neq('id', req.user.id)
      .or(`username.ilike.%${q}%,full_name.ilike.%${q}%,email.ilike.%${q}%`)
      .limit(20);

    if (error) {
      logger.error('Search users error:', error);
      throw error;
    }

    // Transform response
    const transformedUsers = users.map(user => ({
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      bio: user.bio
    }));

    res.json({ 
      success: true, 
      data: transformedUsers,
      count: transformedUsers.length
    });
  } catch (error) {
    logger.error('Search users error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/users/:userId
 * @desc    Get user profile by ID
 * @access  Private
 */
router.get('/:userId', authenticateToken, async (req, res, next) => {
  try {
    const { userId } = req.params;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(userId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid user ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, full_name, bio, created_at')
      .eq('id', userId)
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

    res.json({ 
      success: true, 
      data: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        bio: user.bio,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    logger.error('Get user error:', error);
    next(error);
  }
});

module.exports = router;