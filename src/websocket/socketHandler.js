const { randomUUID } = require('crypto');
const uuidv4 = randomUUID;
const { verifyToken } = require('../utils/jwt');
const supabase = require('../config/supabase');
const logger = require('../utils/logger');
const ErrorCodes = require('../utils/errorCodes');

// Track online users
const onlineUsers = new Map();

/**
 * WebSocket event handler
 */
module.exports = (io) => {
  // Authentication middleware for WebSocket
  io.use((socket, next) => {
    let token = socket.handshake.auth.token;

    // specific fix for postman or clients sending token in headers
    if (!token && socket.handshake.headers.authorization) {
      const authHeader = socket.handshake.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      } else {
        token = authHeader;
      }
    }

    // specific fix for clients sending token in query params
    if (!token && socket.handshake.query && socket.handshake.query.token) {
      token = socket.handshake.query.token;
    }

    if (!token) {
      logger.warn('WebSocket connection attempt without token');
      return next(new Error('Authentication token required'));
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      logger.warn('WebSocket connection attempt with invalid token');
      return next(new Error('Invalid or expired token'));
    }

    socket.userId = decoded.userId;
    logger.debug(`WebSocket authenticated: ${socket.userId}`);
    next();
  });

  // Connection handler
  io.on('connection', async (socket) => {
    try {
      logger.info(`User connected via WebSocket: ${socket.userId} (${socket.id})`);

      // Add to online users
      onlineUsers.set(socket.userId, socket.id);

      // Broadcast user online status
      io.emit('user_online', {
        userId: socket.userId,
        timestamp: new Date().toISOString()
      });

      // Join user's personal room
      socket.join(`user:${socket.userId}`);

      // Join all groups user is member of
      try {
        const { data: groups } = await supabase
          .from('group_members')
          .select('group_id')
          .eq('user_id', socket.userId);

        if (groups) {
          groups.forEach(g => {
            socket.join(`group:${g.group_id}`);
            logger.debug(`User ${socket.userId} joined group room: ${g.group_id}`);
          });
        }
      } catch (error) {
        logger.error('Error joining group rooms:', error);
      }

      // ==================== PRIVATE MESSAGE ====================
      socket.on('private_message', async (data) => {
        try {
          const { receiverId, content } = data;

          // Validation
          if (!receiverId || !content) {
            return socket.emit('error', {
              message: 'receiverId and content are required',
              code: ErrorCodes.MISSING_FIELD.code
            });
          }

          if (content.length > 5000) {
            return socket.emit('error', {
              message: 'Message too long (max 5000 characters)',
              code: ErrorCodes.MESSAGE_TOO_LONG.code
            });
          }

          // Check if receiver exists
          const { data: receiver } = await supabase
            .from('users')
            .select('id')
            .eq('id', receiverId)
            .single();

          if (!receiver) {
            return socket.emit('error', {
              message: 'Receiver not found',
              code: ErrorCodes.USER_NOT_FOUND.code
            });
          }

          // Create message
          const messageId = uuidv4();
          const { data: message, error } = await supabase
            .from('messages')
            .insert([{
              id: messageId,
              content,
              sender_id: socket.userId,
              receiver_id: receiverId,
              created_at: new Date().toISOString()
            }])
            .select(`
              *,
              sender:users!messages_sender_id_fkey(id, username, full_name)
            `)
            .single();

          if (error) throw error;

          const transformedMessage = {
            id: message.id,
            content: message.content,
            senderId: message.sender_id,
            receiverId: message.receiver_id,
            createdAt: message.created_at,
            sender: {
              id: message.sender.id,
              username: message.sender.username,
              fullName: message.sender.full_name
            }
          };

          // Send to receiver if online
          io.to(`user:${receiverId}`).emit('private_message', transformedMessage);

          // Send confirmation back to sender
          socket.emit('private_message', transformedMessage);

          logger.info(`Private message sent: ${socket.userId} -> ${receiverId}`);
        } catch (error) {
          logger.error('Private message error:', error);
          socket.emit('error', {
            message: 'Failed to send message',
            code: ErrorCodes.INTERNAL_ERROR.code
          });
        }
      });

      // ==================== GROUP MESSAGE ====================
      socket.on('group_message', async (data) => {
        try {
          const { groupId, content } = data;

          // Validation
          if (!groupId || !content) {
            return socket.emit('error', {
              message: 'groupId and content are required',
              code: ErrorCodes.MISSING_FIELD.code
            });
          }

          if (content.length > 5000) {
            return socket.emit('error', {
              message: 'Message too long (max 5000 characters)',
              code: ErrorCodes.MESSAGE_TOO_LONG.code
            });
          }

          // Verify membership
          const { data: membership } = await supabase
            .from('group_members')
            .select('id')
            .eq('group_id', groupId)
            .eq('user_id', socket.userId)
            .single();

          if (!membership) {
            return socket.emit('error', {
              message: 'You are not a member of this group',
              code: ErrorCodes.NOT_GROUP_MEMBER.code
            });
          }

          // Create message
          const messageId = uuidv4();
          const { data: message, error } = await supabase
            .from('messages')
            .insert([{
              id: messageId,
              content,
              sender_id: socket.userId,
              group_id: groupId,
              created_at: new Date().toISOString()
            }])
            .select(`
              *,
              sender:users!messages_sender_id_fkey(id, username, full_name)
            `)
            .single();

          if (error) throw error;

          const transformedMessage = {
            id: message.id,
            content: message.content,
            senderId: message.sender_id,
            groupId: message.group_id,
            createdAt: message.created_at,
            sender: {
              id: message.sender.id,
              username: message.sender.username,
              fullName: message.sender.full_name
            }
          };

          // Broadcast to all group members
          io.to(`group:${groupId}`).emit('group_message', transformedMessage);

          logger.info(`Group message sent: ${socket.userId} -> group ${groupId}`);
        } catch (error) {
          logger.error('Group message error:', error);
          socket.emit('error', {
            message: 'Failed to send group message',
            code: ErrorCodes.INTERNAL_ERROR.code
          });
        }
      });

      // ==================== TYPING INDICATORS ====================
      socket.on('typing_start', (data) => {
        try {
          const { receiverId, groupId } = data;

          if (receiverId) {
            io.to(`user:${receiverId}`).emit('user_typing', {
              userId: socket.userId,
              receiverId
            });
          } else if (groupId) {
            socket.to(`group:${groupId}`).emit('user_typing', {
              userId: socket.userId,
              groupId
            });
          }
        } catch (error) {
          logger.error('Typing start error:', error);
        }
      });

      socket.on('typing_stop', (data) => {
        try {
          const { receiverId, groupId } = data;

          if (receiverId) {
            io.to(`user:${receiverId}`).emit('user_stopped_typing', {
              userId: socket.userId,
              receiverId
            });
          } else if (groupId) {
            socket.to(`group:${groupId}`).emit('user_stopped_typing', {
              userId: socket.userId,
              groupId
            });
          }
        } catch (error) {
          logger.error('Typing stop error:', error);
        }
      });

      // ==================== MESSAGE EDITED ====================
      socket.on('message_edited', async (data) => {
        try {
          const { messageId, content, receiverId, groupId } = data;

          if (groupId) {
            io.to(`group:${groupId}`).emit('message_edited', {
              messageId,
              content,
              editedAt: new Date().toISOString()
            });
          } else if (receiverId) {
            io.to(`user:${receiverId}`).emit('message_edited', {
              messageId,
              content,
              editedAt: new Date().toISOString()
            });
          }
        } catch (error) {
          logger.error('Message edited broadcast error:', error);
        }
      });

      // ==================== MESSAGE DELETED ====================
      socket.on('message_deleted', async (data) => {
        try {
          const { messageId, receiverId, groupId } = data;

          if (groupId) {
            io.to(`group:${groupId}`).emit('message_deleted', {
              messageId,
              deletedAt: new Date().toISOString()
            });
          } else if (receiverId) {
            io.to(`user:${receiverId}`).emit('message_deleted', {
              messageId,
              deletedAt: new Date().toISOString()
            });
          }
        } catch (error) {
          logger.error('Message deleted broadcast error:', error);
        }
      });

      // ==================== DISCONNECTION ====================
      socket.on('disconnect', (reason) => {
        logger.info(`User disconnected: ${socket.userId} (${socket.id}), reason: ${reason}`);

        // Remove from online users
        onlineUsers.delete(socket.userId);

        // Broadcast user offline status
        io.emit('user_offline', {
          userId: socket.userId,
          timestamp: new Date().toISOString()
        });
      });

      // ==================== ERROR HANDLER ====================
      socket.on('error', (error) => {
        logger.error(`Socket error for user ${socket.userId}:`, error);
      });

    } catch (error) {
      logger.error('Connection handler error:', error);
      socket.disconnect(true);
    }
  });

  // Periodic connection check (every 30 seconds)
  setInterval(() => {
    logger.debug(`Active WebSocket connections: ${onlineUsers.size}`);
  }, 30000);
};