# Real-Time Chat Backend with Supabase

A production-ready real-time chat application backend with WebSocket support, REST APIs, JWT authentication, and Supabase PostgreSQL database.

## Features

### Core Features
- User Authentication (JWT-based)
- Real-time one-to-one messaging via WebSockets
- Message persistence with Supabase
- User profile management
- Secure password hashing (bcrypt)
- Rate limiting (prevents abuse)
- Pagination for chat history
- Online/Offline user status
- Typing indicators
- Comprehensive error codes 
- Group chat rooms
- Message deletion (delete for everyone)
- Message editing

## 📋 Prerequisites

- **Node.js**: Version 18.x or higher
- **pnpm**: Version 8.x or higher
- **Supabase Account**

## 🛠️ Tech Stack

- **Framework**: Express.js
- **Database**: Supabase (PostgreSQL)
- **WebSocket**: Socket.io
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcrypt
- **Validation**: Joi
- **Rate Limiting**: express-rate-limit
- **Logging**: Winston

## 📁 Project Structure

```
chat-backend/
├── src/
│   ├── api/
│   │   ├── auth/
│   │   │   └── route.js          # Authentication endpoints
│   │   ├── users/
│   │   │   └── route.js          # User management
│   │   ├── messages/
│   │   │   └── route.js          # Message operations
│   │   └── groups/
│   │       └── route.js          # Group chat
│   ├── config/
│   │   └── supabase.js           # Supabase client configuration
│   ├── middleware/
│   │   ├── auth.js               # JWT authentication
│   │   ├── errorHandler.js       # Global error handler
│   │   └── rateLimiter.js        # Rate limiting
│   ├── utils/
│   │   ├── jwt.js                # JWT utilities
│   │   ├── validators.js         # Input validation schemas
│   │   ├── logger.js             # Winston logger
│   │   └── errorCodes.js         # Centralized error codes
│   ├── websocket/
│   │   └── socketHandler.js      # WebSocket event handlers
│   └── server.js                 # Main application
├── logs/                         # Log files directory
├── .env.example                  # Environment template
├── .gitignore                    # Git ignore rules
├── package.json                  # Dependencies
├── supabase_schema.sql          # Database schema
└── README.md                     # This file
```

## 🔧 Installation & Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/NeerajCodz/chat-backend
cd chat-backend
```

### Step 2: Install Dependencies

```bash
# Install pnpm globally if you haven't
npm install -g pnpm

# Install project dependencies
pnpm install
```

### Step 3: Set Up Supabase

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com)
   - Click "Start your project"
   - Create a new project
   - Wait for the project to be ready (~2 minutes)

2. **Get Your Supabase Credentials**
   - Go to Project Settings → API
   - Copy your:
     - Project URL (e.g., `https://xxxxx.supabase.co`)
     - `service_role` key (secret)
     - `anon` key (public)

3. **Run the Database Schema**
   - Go to SQL Editor in your Supabase dashboard
   - Copy the contents of `supabase_schema.sql`
   - Paste and run the SQL
   - You should see: "Database schema created successfully!"

### Step 4: Configure Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Supabase Configuration
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key-here
SUPABASE_ANON_KEY=your-anon-key-here

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-min-32-characters-long-random-string
JWT_EXPIRES_IN=7d

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS Configuration
CORS_ORIGIN=*

# Logging
LOG_LEVEL=debug
```

**Important**: Replace the placeholder values with your actual Supabase credentials!

### Step 5: Generate a Secure JWT Secret

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Or use OpenSSL
openssl rand -hex 64
```

### Step 6: Start the Server

```bash
# Development mode (with auto-restart)
pnpm run dev

# Production mode
pnpm start
```

You should see:
```
Server running on port 3000
Environment: development
Supabase URL: https://xxxxx.supabase.co
Supabase connected successfully
```

## ACTIVE ROUTES

**Authentication:**
- **src/api/auth/route.js**
  - POST /api/auth/register
  - POST /api/auth/login

**Users:**
- **src/api/users/route.js**
  - GET /api/users/me
  - PUT /api/users/me
  - GET /api/users/search
  - GET /api/users/:userId

**Messages:**
- **src/api/messages/route.js**
  - GET /api/messages/user/:userId
  - PUT /api/messages/:messageId
  - DELETE /api/messages/:messageId

**Groups:**
- **src/api/groups/route.js**
  - POST /api/groups
  - GET /api/groups
  - GET /api/groups/:groupId
  - GET /api/groups/:groupId/messages
  - POST /api/groups/:groupId/members
  - DELETE /api/groups/:groupId/members/:userId

## 🧪 Testing the API

### Test Health Endpoint

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "success": true,
  "status": "ok",
  "timestamp": "2026-01-15T10:00:00.000Z",
  "uptime": 5.123,
  "database": "connected"
}
```

### Test User Registration

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "johndoe",
    "email": "john@example.com",
    "password": "SecurePass123",
    "fullName": "John Doe"
  }'
```

Response:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "username": "johndoe",
      "email": "john@example.com",
      "fullName": "John Doe",
      "createdAt": "2026-01-15T10:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "message": "User registered successfully"
}
```

### Test User Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecurePass123"
  }'
```

## 📚 API Documentation

### Authentication Endpoints

#### POST /api/auth/register
Register a new user.

**Request Body:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass123",
  "fullName": "John Doe"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", "username": "johndoe", ... },
    "token": "jwt-token"
  },
  "message": "User registered successfully"
}
```

#### POST /api/auth/login
Authenticate and get JWT token.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", ... },
    "token": "jwt-token"
  },
  "message": "Login successful"
}
```

### User Endpoints (Requires Authentication)

All user endpoints require the `Authorization: Bearer <token>` header.

#### GET /api/users/me
Get current user profile.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "username": "johndoe",
    "email": "john@example.com",
    "fullName": "John Doe",
    "bio": "Software Developer",
    "createdAt": "2026-01-15T10:00:00.000Z",
    "updatedAt": "2026-01-15T10:00:00.000Z"
  }
}
```

#### PUT /api/users/me
Update user profile.

**Request Body:**
```json
{
  "fullName": "John Updated Doe",
  "bio": "Senior Software Developer"
}
```

#### GET /api/users/search?q=john
Search for users.

**Query Parameters:**
- `q` (required): Search query (min 2 characters)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "username": "johndoe",
      "fullName": "John Doe",
      "bio": "Software Developer"
    }
  ],
  "count": 1
}
```

#### GET /api/users/:userId
Get user profile by ID.

### Message Endpoints (Requires Authentication)

#### GET /api/messages/user/:userId?page=1&limit=50
Get chat history with a specific user.

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)

**Response (200):**
```json
{
  "success": true,
  "data": {
    "messages": [
      {
        "id": "uuid",
        "content": "Hello!",
        "senderId": "uuid",
        "receiverId": "uuid",
        "isDeleted": false,
        "editedAt": null,
        "createdAt": "2026-01-15T10:00:00.000Z",
        "sender": {
          "id": "uuid",
          "username": "johndoe",
          "fullName": "John Doe"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 100,
      "totalPages": 2,
      "hasMore": true
    }
  }
}
```

#### PUT /api/messages/:messageId
Edit a message.

**Request Body:**
```json
{
  "content": "Updated message content"
}
```

#### DELETE /api/messages/:messageId
Delete a message (soft delete).

**Response (200):**
```json
{
  "success": true,
  "message": "Message deleted successfully"
}
```

### Group Endpoints (Requires Authentication)

#### POST /api/groups
Create a new group.

**Request Body:**
```json
{
  "name": "Project Team",
  "description": "Team collaboration group",
  "memberIds": ["user-uuid-1", "user-uuid-2"]
}
```

#### GET /api/groups
Get all groups where user is a member.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Project Team",
      "description": "Team collaboration",
      "createdBy": "uuid",
      "creator": { "id": "uuid", "username": "johndoe", ... },
      "members": [...],
      "messageCount": 50,
      "memberCount": 5
    }
  ],
  "count": 1
}
```

#### GET /api/groups/:groupId
Get group details.

#### GET /api/groups/:groupId/messages?page=1&limit=50
Get group chat history.

#### POST /api/groups/:groupId/members
Add members to group (creator only).

**Request Body:**
```json
{
  "memberIds": ["user-uuid-3", "user-uuid-4"]
}
```

#### DELETE /api/groups/:groupId/members/:userId
Remove member from group.

## 🔌 WebSocket Events

### Connecting to WebSocket

The WebSocket server supports multiple authentication methods to accommodate various client implementations.

**Connection URL**: `http://localhost:3000`

**Authentication Methods:**

1. **Standard Auth Object (Preferred for Client Libraries)**
   ```javascript
   import io from 'socket.io-client';

   const socket = io('http://localhost:3000', {
     auth: {
       token: 'YOUR_JWT_TOKEN'
     }
   });
   ```

2. **Authorization Header (Useful for Postman/Native Clients)**
   *   **Key**: `Authorization`
   *   **Value**: `Bearer YOUR_JWT_TOKEN` (or just `YOUR_JWT_TOKEN`)

3. **Query Parameter (Fallback)**
   *   **Key**: `token`
   *   **Value**: `YOUR_JWT_TOKEN`

   ```javascript
   // Example URL with query param
   const socket = io('http://localhost:3000?token=YOUR_JWT_TOKEN');
   ```

**Connection Handling:**

```javascript
socket.on('connect', () => {
  console.log('Connected to WebSocket server');
});

socket.on('connect_error', (err) => {
  console.error('Connection failed:', err.message);
});
```

### Client to Server Events

#### Send Private Message
```javascript
socket.emit('private_message', {
  receiverId: 'user-uuid',
  content: 'Hello!'
});
```

#### Send Group Message
```javascript
socket.emit('group_message', {
  groupId: 'group-uuid',
  content: 'Hello group!'
});
```

#### Typing Indicators
```javascript
// Start typing
socket.emit('typing_start', { receiverId: 'user-uuid' });

// Stop typing
socket.emit('typing_stop', { receiverId: 'user-uuid' });
```

### Server to Client Events

#### Receive Private Message
```javascript
socket.on('private_message', (message) => {
  console.log('New message:', message);
  // message: { id, senderId, receiverId, content, createdAt, sender: {...} }
});
```

#### Receive Group Message
```javascript
socket.on('group_message', (message) => {
  console.log('Group message:', message);
});
```

#### User Status Events
```javascript
socket.on('user_online', ({ userId, timestamp }) => {
  console.log(`User ${userId} is online`);
});

socket.on('user_offline', ({ userId, timestamp }) => {
  console.log(`User ${userId} is offline`);
});
```

#### Typing Events
```javascript
socket.on('user_typing', ({ userId, receiverId }) => {
  console.log(`User ${userId} is typing...`);
});

socket.on('user_stopped_typing', ({ userId }) => {
  console.log(`User ${userId} stopped typing`);
});
```

#### Message Updates
```javascript
socket.on('message_edited', ({ messageId, content, editedAt }) => {
  // Update message in UI
});

socket.on('message_deleted', ({ messageId, deletedAt }) => {
  // Remove or mark message as deleted in UI
});
```

#### Error Handling
```javascript
socket.on('error', ({ message, code }) => {
  console.error('Socket error:', message, code);
});
```

## 📋 Error Codes

All API responses include standardized error codes:

### Authentication Errors (1xxx)
- `NO_TOKEN` - Missing authentication token
- `INVALID_TOKEN` - Invalid or malformed token
- `TOKEN_EXPIRED` - Token has expired
- `INVALID_CREDENTIALS` - Wrong email or password
- `USER_NOT_FOUND` - User doesn't exist
- `AUTH_ERROR` - General authentication error

### Validation Errors (2xxx)
- `VALIDATION_ERROR` - Input validation failed
- `MISSING_FIELD` - Required field missing
- `INVALID_FORMAT` - Invalid data format
- `INVALID_UUID` - Invalid UUID format

### User Errors (3xxx)
- `USER_EXISTS` - User already registered
- `USERNAME_TAKEN` - Username in use
- `EMAIL_TAKEN` - Email already registered
- `MISSING_QUERY` - Search query missing

### Message Errors (4xxx)
- `MESSAGE_NOT_FOUND` - Message doesn't exist
- `MESSAGE_DELETED` - Message already deleted
- `CANNOT_EDIT_MESSAGE` - No permission to edit
- `CANNOT_DELETE_MESSAGE` - No permission to delete
- `MESSAGE_TOO_LONG` - Message exceeds 5000 chars

### Group Errors (5xxx)
- `GROUP_NOT_FOUND` - Group doesn't exist
- `NOT_GROUP_MEMBER` - User not in group
- `ALREADY_GROUP_MEMBER` - User already in group
- `CANNOT_LEAVE_GROUP` - Creator cannot leave
- `GROUP_NAME_TAKEN` - Group name in use

### Permission Errors (6xxx)
- `FORBIDDEN` - Action not allowed
- `UNAUTHORIZED` - Not authenticated
- `INSUFFICIENT_PERMISSIONS` - Missing permissions

### Rate Limit Errors (7xxx)
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `AUTH_RATE_LIMIT_EXCEEDED` - Too many auth attempts
- `MESSAGE_RATE_LIMIT_EXCEEDED` - Too many messages

### Server Errors (9xxx)
- `INTERNAL_ERROR` - Server error
- `DATABASE_ERROR` - Database error
- `SERVICE_UNAVAILABLE` - Service down
- `ROUTE_NOT_FOUND` - Invalid endpoint

## 🔒 Security Features

- **JWT Authentication**: Secure token-based auth
- **Password Hashing**: bcrypt with 10 salt rounds
- **Rate Limiting**: Prevents API abuse
  - General API: 100 requests per 15 minutes
  - Auth endpoints: 5 requests per 15 minutes
  - Messages: 50 per minute
- **Authorization**: Users can only access own resources
- **Input Validation**: Joi schema validation
- **SQL Injection Protection**: Supabase parameterized queries
- **CORS Configuration**: Configurable allowed origins
- **RLS Policies**: Row Level Security in Supabase

## 📊 Monitoring & Logging

Logs are stored in the `logs/` directory:
- `error.log` - Error-level logs only
- `combined.log` - All logs

View logs in real-time:
```bash
# All logs
tail -f logs/combined.log

# Errors only
tail -f logs/error.log
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License

## 🙏 Acknowledgments

- Express.js for the web framework
- Supabase for the amazing database platform
- Socket.io for WebSocket support
- The open-source community

## 📞 Support

- 🐛 Issues: [GitHub Issues](https://github.com/NeerajCodz/chat-backend/issues)
- 📖 Supabase Docs: [supabase.com/docs](https://supabase.com/docs)