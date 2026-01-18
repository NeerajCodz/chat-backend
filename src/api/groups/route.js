const express = require('express');
const { randomUUID } = require('crypto');
const uuidv4 = randomUUID;
const supabase = require('../../config/supabase');
const authenticateToken = require('../../middleware/auth');
const { createGroupSchema } = require('../../utils/validators');
const ErrorCodes = require('../../utils/errorCodes');
const logger = require('../../utils/logger');

const router = express.Router();

/**
 * @route   POST /api/groups
 * @desc    Create a new group
 * @access  Private
 */
router.post('/', authenticateToken, async (req, res, next) => {
  try {
    // Validate input
    const { error, value } = createGroupSchema.validate(req.body);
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

    const { name, description, memberIds } = value;

    // Validate all member IDs exist
    const { data: validMembers, error: memberError } = await supabase
      .from('users')
      .select('id')
      .in('id', memberIds);

    if (memberError || validMembers.length !== memberIds.length) {
      return res.status(ErrorCodes.USER_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'One or more user IDs are invalid',
          code: ErrorCodes.USER_NOT_FOUND.code
        }
      });
    }

    // Remove duplicate member IDs
    const uniqueMemberIds = [...new Set([req.user.id, ...memberIds])];

    // Create group
    const groupId = uuidv4();
    const { data: group, error: groupError } = await supabase
      .from('groups')
      .insert([{
        id: groupId,
        name,
        description: description || null,
        created_by: req.user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }])
      .select()
      .single();

    if (groupError) {
      logger.error('Create group error:', groupError);
      throw groupError;
    }

    // Add members
    const membersToInsert = uniqueMemberIds.map(userId => ({
      id: uuidv4(),
      group_id: groupId,
      user_id: userId,
      joined_at: new Date().toISOString()
    }));

    const { error: membersError } = await supabase
      .from('group_members')
      .insert(membersToInsert);

    if (membersError) {
      logger.error('Add group members error:', membersError);
      throw membersError;
    }

    // Fetch complete group data with members
    const { data: completeGroup } = await supabase
      .from('groups')
      .select(`
        *,
        creator:users!groups_created_by_fkey(id, username, full_name),
        group_members(
          id,
          joined_at,
          user:users(id, username, full_name)
        )
      `)
      .eq('id', groupId)
      .single();

    logger.info(`Group created: ${groupId} by user ${req.user.id}`);

    res.status(201).json({
      success: true,
      data: {
        id: completeGroup.id,
        name: completeGroup.name,
        description: completeGroup.description,
        createdBy: completeGroup.created_by,
        createdAt: completeGroup.created_at,
        updatedAt: completeGroup.updated_at,
        creator: {
          id: completeGroup.creator.id,
          username: completeGroup.creator.username,
          fullName: completeGroup.creator.full_name
        },
        members: completeGroup.group_members.map(m => ({
          id: m.id,
          joinedAt: m.joined_at,
          user: {
            id: m.user.id,
            username: m.user.username,
            fullName: m.user.full_name
          }
        }))
      },
      message: 'Group created successfully'
    });
  } catch (error) {
    logger.error('Create group error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/groups
 * @desc    Get all groups where user is a member
 * @access  Private
 */
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    // Get all groups where user is a member
    const { data: groups, error } = await supabase
      .from('groups')
      .select(`
        *,
        creator:users!groups_created_by_fkey(id, username, full_name),
        group_members!inner(
          id,
          joined_at,
          user:users(id, username, full_name)
        )
      `)
      .eq('group_members.user_id', req.user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      logger.error('Get groups error:', error);
      throw error;
    }

    // Get message counts for each group
    const groupIds = groups.map(g => g.id);
    const { data: messageCounts } = await supabase
      .from('messages')
      .select('group_id')
      .in('group_id', groupIds);

    const messageCountMap = {};
    if (messageCounts) {
      messageCounts.forEach(msg => {
        messageCountMap[msg.group_id] = (messageCountMap[msg.group_id] || 0) + 1;
      });
    }

    // Transform response
    const transformedGroups = groups.map(group => ({
      id: group.id,
      name: group.name,
      description: group.description,
      createdBy: group.created_by,
      createdAt: group.created_at,
      updatedAt: group.updated_at,
      creator: {
        id: group.creator.id,
        username: group.creator.username,
        fullName: group.creator.full_name
      },
      members: group.group_members.map(m => ({
        id: m.id,
        joinedAt: m.joined_at,
        user: {
          id: m.user.id,
          username: m.user.username,
          fullName: m.user.full_name
        }
      })),
      messageCount: messageCountMap[group.id] || 0,
      memberCount: group.group_members.length
    }));

    res.json({
      success: true,
      data: transformedGroups,
      count: transformedGroups.length
    });
  } catch (error) {
    logger.error('Get groups error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/groups/:groupId
 * @desc    Get group details
 * @access  Private
 */
router.get('/:groupId', authenticateToken, async (req, res, next) => {
  try {
    const { groupId } = req.params;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(groupId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid group ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    // Check if user is member
    const { data: membership } = await supabase
      .from('group_members')
      .select('id')
      .eq('group_id', groupId)
      .eq('user_id', req.user.id)
      .single();

    if (!membership) {
      return res.status(ErrorCodes.NOT_GROUP_MEMBER.status).json({
        success: false,
        error: {
          message: 'You are not a member of this group',
          code: ErrorCodes.NOT_GROUP_MEMBER.code
        }
      });
    }

    const { data: group, error } = await supabase
      .from('groups')
      .select(`
        *,
        creator:users!groups_created_by_fkey(id, username, full_name),
        group_members(
          id,
          joined_at,
          user:users(id, username, full_name)
        )
      `)
      .eq('id', groupId)
      .single();

    if (error || !group) {
      return res.status(ErrorCodes.GROUP_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'Group not found',
          code: ErrorCodes.GROUP_NOT_FOUND.code
        }
      });
    }

    // Get message count
    const { count: messageCount } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('group_id', groupId);

    res.json({
      success: true,
      data: {
        id: group.id,
        name: group.name,
        description: group.description,
        createdBy: group.created_by,
        createdAt: group.created_at,
        updatedAt: group.updated_at,
        creator: {
          id: group.creator.id,
          username: group.creator.username,
          fullName: group.creator.full_name
        },
        members: group.group_members.map(m => ({
          id: m.id,
          joinedAt: m.joined_at,
          user: {
            id: m.user.id,
            username: m.user.username,
            fullName: m.user.full_name
          }
        })),
        messageCount: messageCount || 0
      }
    });
  } catch (error) {
    logger.error('Get group error:', error);
    next(error);
  }
});

/**
 * @route   GET /api/groups/:groupId/messages
 * @desc    Get group chat history
 * @access  Private
 */
router.get('/:groupId/messages', authenticateToken, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit) || 50), 100);
    const offset = (page - 1) * limit;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(groupId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid group ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    // Check if user is member
    const { data: membership } = await supabase
      .from('group_members')
      .select('id')
      .eq('group_id', groupId)
      .eq('user_id', req.user.id)
      .single();

    if (!membership) {
      return res.status(ErrorCodes.NOT_GROUP_MEMBER.status).json({
        success: false,
        error: {
          message: 'You are not a member of this group',
          code: ErrorCodes.NOT_GROUP_MEMBER.code
        }
      });
    }

    // Fetch messages
    const { data: messages, error, count } = await supabase
      .from('messages')
      .select(`
        *,
        sender:users!messages_sender_id_fkey(id, username, full_name)
      `, { count: 'exact' })
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      logger.error('Get group messages error:', error);
      throw error;
    }

    // Transform messages
    const transformedMessages = messages.map(msg => ({
      id: msg.id,
      content: msg.content,
      senderId: msg.sender_id,
      groupId: msg.group_id,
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
    logger.error('Get group messages error:', error);
    next(error);
  }
});

/**
 * @route   POST /api/groups/:groupId/members
 * @desc    Add members to group
 * @access  Private (only group creator)
 */
router.post('/:groupId/members', authenticateToken, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { memberIds } = req.body;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(groupId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid group ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    if (!memberIds || !Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(ErrorCodes.VALIDATION_ERROR.status).json({
        success: false,
        error: {
          message: 'memberIds must be a non-empty array',
          code: ErrorCodes.VALIDATION_ERROR.code
        }
      });
    }

    // Check if user is group creator
    const { data: group } = await supabase
      .from('groups')
      .select('id, created_by')
      .eq('id', groupId)
      .single();

    if (!group) {
      return res.status(ErrorCodes.GROUP_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'Group not found',
          code: ErrorCodes.GROUP_NOT_FOUND.code
        }
      });
    }

    if (group.created_by !== req.user.id) {
      return res.status(ErrorCodes.INSUFFICIENT_PERMISSIONS.status).json({
        success: false,
        error: {
          message: 'Only group creator can add members',
          code: ErrorCodes.INSUFFICIENT_PERMISSIONS.code
        }
      });
    }

    // Validate all member IDs exist
    const { data: validMembers } = await supabase
      .from('users')
      .select('id')
      .in('id', memberIds);

    if (validMembers.length !== memberIds.length) {
      return res.status(ErrorCodes.USER_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'One or more user IDs are invalid',
          code: ErrorCodes.USER_NOT_FOUND.code
        }
      });
    }

    // Get existing members
    const { data: existingMembers } = await supabase
      .from('group_members')
      .select('user_id')
      .eq('group_id', groupId);

    const existingUserIds = new Set(existingMembers.map(m => m.user_id));
    const newMemberIds = memberIds.filter(id => !existingUserIds.has(id));

    if (newMemberIds.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'All users are already members'
      });
    }

    // Add new members
    const membersToInsert = newMemberIds.map(userId => ({
      id: uuidv4(),
      group_id: groupId,
      user_id: userId,
      joined_at: new Date().toISOString()
    }));

    const { error: insertError } = await supabase
      .from('group_members')
      .insert(membersToInsert);

    if (insertError) {
      logger.error('Add group members error:', insertError);
      throw insertError;
    }

    // Fetch added members with user info
    const { data: addedMembers } = await supabase
      .from('group_members')
      .select(`
        id,
        joined_at,
        user:users(id, username, full_name)
      `)
      .eq('group_id', groupId)
      .in('user_id', newMemberIds);

    logger.info(`Added ${newMemberIds.length} members to group ${groupId}`);

    res.json({
      success: true,
      data: addedMembers.map(m => ({
        id: m.id,
        joinedAt: m.joined_at,
        user: {
          id: m.user.id,
          username: m.user.username,
          fullName: m.user.full_name
        }
      })),
      message: `${newMemberIds.length} member(s) added successfully`
    });
  } catch (error) {
    logger.error('Add group members error:', error);
    next(error);
  }
});

/**
 * @route   DELETE /api/groups/:groupId/members/:userId
 * @desc    Remove member from group
 * @access  Private (group creator or the member themselves)
 */
router.delete('/:groupId/members/:userId', authenticateToken, async (req, res, next) => {
  try {
    const { groupId, userId } = req.params;

    // Validate UUID formats
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(groupId) || !uuidRegex.test(userId)) {
      return res.status(ErrorCodes.INVALID_UUID.status).json({
        success: false,
        error: {
          message: 'Invalid ID format',
          code: ErrorCodes.INVALID_UUID.code
        }
      });
    }

    // Get group
    const { data: group } = await supabase
      .from('groups')
      .select('id, created_by')
      .eq('id', groupId)
      .single();

    if (!group) {
      return res.status(ErrorCodes.GROUP_NOT_FOUND.status).json({
        success: false,
        error: {
          message: 'Group not found',
          code: ErrorCodes.GROUP_NOT_FOUND.code
        }
      });
    }

    // Check permissions
    if (group.created_by !== req.user.id && userId !== req.user.id) {
      return res.status(ErrorCodes.INSUFFICIENT_PERMISSIONS.status).json({
        success: false,
        error: {
          message: 'You can only remove yourself or you must be the group creator',
          code: ErrorCodes.INSUFFICIENT_PERMISSIONS.code
        }
      });
    }

    // Cannot remove group creator
    if (userId === group.created_by) {
      return res.status(ErrorCodes.CANNOT_LEAVE_GROUP.status).json({
        success: false,
        error: {
          message: 'Group creator cannot leave the group',
          code: ErrorCodes.CANNOT_LEAVE_GROUP.code
        }
      });
    }

    // Remove member
    const { error: deleteError } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId);

    if (deleteError) {
      logger.error('Remove group member error:', deleteError);
      throw deleteError;
    }

    logger.info(`Removed user ${userId} from group ${groupId}`);

    res.json({
      success: true,
      message: 'Member removed successfully'
    });
  } catch (error) {
    logger.error('Remove group member error:', error);
    next(error);
  }
});

module.exports = router;
