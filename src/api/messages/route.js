const express = require('express');
const supabase = require('../../config/supabase');
const authenticateToken = require('../../middleware/auth');
const { editMessageSchema, messageSchema } = require('../../utils/validators');
const { messageLimiter } = require('../../middleware/rateLimiter');
const { randomUUID } = require('crypto');
const uuidv4 = randomUUID;
const ErrorCodes = require('../../utils/errorCodes');
const logger = require('../../utils/logger');

const router = express.Router();

/**
 * @route   POST /api/messages
 * @desc    Send a new message (private or group)
 * @access  Private
 */
router.post('/', authenticateToken, messageLimiter, async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = messageSchema.validate(req.body);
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

    const { content, receiverId, groupId } = value;

    // Check if receiver/group exists
    if (receiverId) {
      const { data: receiver } = await supabase.from('users').select('id').eq('id', receiverId).single();
      if (!receiver) {
        return res.status(ErrorCodes.USER_NOT_FOUND.status).json({
          success: false,
          error: { message: 'Receiver not found', code: ErrorCodes.USER_NOT_FOUND.code }
        });
      }
    } else if (groupId) {
      const { data: group } = await supabase.from('groups').select('id').eq('id', groupId).single();
      if (!group) {
        return res.status(ErrorCodes.GROUP_NOT_FOUND.status).json({
          success: false,
          error: { message: 'Group not found', code: ErrorCodes.GROUP_NOT_FOUND.code }
        });
      }

      // Check membership
      const { data: membership } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('user_id', req.user.id)
        .single();

      if (!membership) {
        return res.status(ErrorCodes.NOT_GROUP_MEMBER.status).json({
          success: false,
          error: { message: 'You are not a member of this group', code: ErrorCodes.NOT_GROUP_MEMBER.code }
        });
      }
    }

    // Create message
    const messageId = uuidv4();
    const { data: message, error: insertError } = await supabase
      .from('messages')
      .insert([{
        id: messageId,
        content,
        sender_id: req.user.id,
        receiver_id: receiverId || null,
        group_id: groupId || null,
        created_at: new Date().toISOString()
      }])
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username, full_name)
      `)
      .single();

    if (insertError) throw insertError;

    res.status(201).json({
      success: true,
      data: {
        id: message.id,
        content: message.content,
        senderId: message.sender_id,
        receiverId: message.receiver_id,
        groupId: message.group_id,
        createdAt: message.created_at,
        sender: {
          id: message.sender.id,
          username: message.sender.username,
          fullName: message.sender.full_name
        }
      }
    });
  } catch (error) {
    logger.error('Send message error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/messages/conversations
 * @desc    Get list of recent conversations
 * @access  Private
 */
router.get('/conversations', authenticateToken, async (req, res, next) => {
  try {
    const { data: convData, error: convError } = await supabase
      .from('user_conversations')
      .select('conversation_with_user_id, last_message_at, message_count')
      .eq('user_id', req.user.id)
      .order('last_message_at', { ascending: false });

    if (convError) throw convError;

    if (!convData || convData.length === 0) {
      return res.json({ success: true, data: [] });
    }

    // Fetch user details for each conversation
    const userIds = convData.map(c => c.conversation_with_user_id).filter(id => id !== null);

    if (userIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, username, full_name')
      .in('id', userIds);

    if (userError) throw userError;

    const userMap = {};
    userData.forEach(u => { userMap[u.id] = u; });

    const transformedData = convData.map(item => ({
      userId: item.conversation_with_user_id,
      lastMessageAt: item.last_message_at,
      messageCount: item.message_count,
      user: userMap[item.conversation_with_user_id] || { id: item.conversation_with_user_id, username: 'Unknown', fullName: 'Unknown' }
    }));

    res.json({
      success: true,
      data: transformedData
    });
  } catch (error) {
    logger.error('Get conversations error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/messages/user/:userId
 * @desc    Get chat history with a specific user (one-to-one)
 * @access  Private
 */
router.get('/user/:userId', authenticateToken, async (req, res, next) => {
  try {
    const { userId } = req.params;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit) || 50), 100);
    const offset = (page - 1) * limit;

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

    // Check if user exists
    const { data: userExists } = await supabase
      .from('users')
      .select('id')
      .eq('id', userId)
      .single();

    if (!userExists) {
      return res.status(ErrorCodes.USER_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'User not found',
          code: ErrorCodes.USER_NOT_FOUND.code
        }
      });
    }

    // Fetch messages with sender info
    const { data: messages, error, count } = await supabase
      .from('messages')
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username, full_name)
      `, { count: 'exact' })
      .is('group_id', null)
      .or(`and(sender_id.eq.${req.user.id},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${req.user.id})`)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      logger.error('Get messages error:', error);
      throw error;
    }

    // Transform messages
    const transformedMessages = messages.map(msg => ({
      id: msg.id,
      content: msg.content,
      senderId: msg.sender_id,
      receiverId: msg.receiver_id,
      isDeleted: msg.is_deleted,
      editedAt: msg.edited_at,
      createdAt: msg.created_at,
      sender: {
        id: msg.sender.id,
        username: msg.sender.username,
        fullName: msg.sender.full_name
      }
    })).reverse();

    res.json({
      success: true,
      data: {
        messages: transformedMessages,
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit),
          hasMore: offset + messages.length < (count || 0)
        }
      }
    });
  } catch (error) {
    logger.error('Get messages error:', error);
    next(error);
  }
});

/**
 * @route   PUT /api/messages/:messageId
 * @desc    Edit a message
 * @access  Private
 */
router.put('/:messageId', authenticateToken, async (req, res, next) => {
  try {
    const { messageId } = req.params;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(messageId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid message ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    // Validate input
    const { error, value } = editMessageSchema.validate(req.body);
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

    // Find message
    const { data: message, error: fetchError } = await supabase
      .from('messages')
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username, full_name)
      `)
      .eq('id', messageId)
      .single();

    if (fetchError || !message) {
      return res.status(ErrorCodes.MESSAGE_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'Message not found',
          code: ErrorCodes.MESSAGE_NOT_FOUND.code
        }
      });
    }

    // Check if message is deleted
    if (message.is_deleted) {
      return res.status(ErrorCodes.MESSAGE_DELETED.status).json({
        success: false,
        error: {
          message: 'Cannot edit deleted message',
          code: ErrorCodes.MESSAGE_DELETED.code
        }
      });
    }

    // Check ownership
    if (message.sender_id !== req.user.id) {
      return res.status(ErrorCodes.CANNOT_EDIT_MESSAGE.status).json({
        success: false,
        error: {
          message: 'You can only edit your own messages',
          code: ErrorCodes.CANNOT_EDIT_MESSAGE.code
        }
      });
    }

    // Update message
    const { data: updatedMessage, error: updateError } = await supabase
      .from('messages')
      .update({
        content: value.content,
        edited_at: new Date().toISOString()
      })
      .eq('id', messageId)
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username, full_name)
      `)
      .single();

    if (updateError) {
      logger.error('Update message error:', updateError);
      throw updateError;
    }

    logger.info(`Message edited: ${messageId} by user ${req.user.id}`);

    res.json({
      success: true,
      data: {
        id: updatedMessage.id,
        content: updatedMessage.content,
        senderId: updatedMessage.sender_id,
        receiverId: updatedMessage.receiver_id,
        groupId: updatedMessage.group_id,
        isDeleted: updatedMessage.is_deleted,
        editedAt: updatedMessage.edited_at,
        createdAt: updatedMessage.created_at,
        sender: {
          id: updatedMessage.sender.id,
          username: updatedMessage.sender.username,
          fullName: updatedMessage.sender.full_name
        }
      },
      message: 'Message updated successfully'
    });
  } catch (error) {
    logger.error('Edit message error:', error);
    next(error);
  }
});

/**
 * @route   DELETE /api/messages/:messageId
 * @desc    Delete a message (soft delete)
 * @access  Private
 */
router.delete('/:messageId', authenticateToken, async (req, res, next) => {
  try {
    const { messageId } = req.params;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(messageId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid message ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    // Find message
    const { data: message, error: fetchError } = await supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .single();

    if (fetchError || !message) {
      return res.status(ErrorCodes.MESSAGE_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'Message not found',
          code: ErrorCodes.MESSAGE_NOT_FOUND.code
        }
      });
    }

    // Check if already deleted
    if (message.is_deleted) {
      return res.status(ErrorCodes.MESSAGE_DELETED.status).json({
        success: false,
        error: {
          message: 'Message already deleted',
          code: ErrorCodes.MESSAGE_DELETED.code
        }
      });
    }

    // Check ownership
    if (message.sender_id !== req.user.id) {
      return res.status(ErrorCodes.CANNOT_DELETE_MESSAGE.status).json({
        success: false,
        error: {
          message: 'You can only delete your own messages',
          code: ErrorCodes.CANNOT_DELETE_MESSAGE.code
        }
      });
    }

    // Soft delete message
    const { error: deleteError } = await supabase
      .from('messages')
      .update({
        is_deleted: true,
        content: 'This message was deleted'
      })
      .eq('id', messageId);

    if (deleteError) {
      logger.error('Delete message error:', deleteError);
      throw deleteError;
    }

    logger.info(`Message deleted: ${messageId} by user ${req.user.id}`);

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    logger.error('Delete message error:', error);
    next(error);
  }
});

module.exports = router;