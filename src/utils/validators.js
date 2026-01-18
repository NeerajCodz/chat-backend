const Joi = require('joi');

// Registration schema
const registerSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(30)
    .required()
    .messages({
      'string.alphanum': 'Username must contain only alphanumeric characters',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username cannot exceed 30 characters',
      'any.required': 'Username is required'
    }),
  
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
  
  password: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
      'any.required': 'Password is required'
    }),
  
  fullName: Joi.string()
    .min(1)
    .max(100)
    .required()
    .messages({
      'string.min': 'Full name is required',
      'string.max': 'Full name cannot exceed 100 characters',
      'any.required': 'Full name is required'
    })
});

// Login schema
const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email is required'
    }),
  
  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Password is required'
    })
});

// Update user schema
const updateUserSchema = Joi.object({
  fullName: Joi.string()
    .min(1)
    .max(100)
    .messages({
      'string.min': 'Full name cannot be empty',
      'string.max': 'Full name cannot exceed 100 characters'
    }),
  
  bio: Joi.string()
    .max(500)
    .allow('')
    .messages({
      'string.max': 'Bio cannot exceed 500 characters'
    })
}).min(1).messages({
  'object.min': 'At least one field must be provided for update'
});

// Message schema
const messageSchema = Joi.object({
  receiverId: Joi.string().uuid(),
  groupId: Joi.string().uuid(),
  content: Joi.string()
    .min(1)
    .max(5000)
    .required()
    .messages({
      'string.min': 'Message cannot be empty',
      'string.max': 'Message cannot exceed 5000 characters',
      'any.required': 'Message content is required'
    })
}).xor('receiverId', 'groupId').messages({
  'object.xor': 'Either receiverId or groupId must be provided, but not both'
});

// Edit message schema
const editMessageSchema = Joi.object({
  content: Joi.string()
    .min(1)
    .max(5000)
    .required()
    .messages({
      'string.min': 'Message cannot be empty',
      'string.max': 'Message cannot exceed 5000 characters',
      'any.required': 'Message content is required'
    })
});

// Create group schema
const createGroupSchema = Joi.object({
  name: Joi.string()
    .min(1)
    .max(100)
    .required()
    .messages({
      'string.min': 'Group name is required',
      'string.max': 'Group name cannot exceed 100 characters',
      'any.required': 'Group name is required'
    }),
  
  description: Joi.string()
    .max(500)
    .allow('')
    .messages({
      'string.max': 'Description cannot exceed 500 characters'
    }),
  
  memberIds: Joi.array()
    .items(Joi.string().uuid())
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one member must be added to the group',
      'any.required': 'Member list is required'
    })
});

module.exports = {
  registerSchema,
  loginSchema,
  updateUserSchema,
  messageSchema,
  editMessageSchema,
  createGroupSchema
};