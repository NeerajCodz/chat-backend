# Chat API Walkthrough & Documentation

This guide provides a comprehensive walkthrough of the Chat API using a real-world scenario involving two users, **Alice** and **Bob**. It covers Authentication, User Management, Direct Messaging, and Group Chats.

---

## Scenario Setup

- **Alice**: A new user wanting to chat.
- **Bob**: Another user who will be Alice's friend.
- **Goals**: Register, Login, Update Profile, Search Users, Send Direct Messages, Create Groups, and Chat in Groups.

---

## 1. Authentication 

### 1.1 Register Alice
**Endpoint:** `POST /api/auth/register`  
**Description:** Create a new account for Alice.

**Request:**
```json
// POST /api/auth/register
{
  "username": "alice_wonder",
  "email": "alice@example.com",
  "password": "securePassword123",
  "fullName": "Alice Wonderland"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user-uuid-alice",
      "username": "alice_wonder",
      "email": "alice@example.com",
      "fullName": "Alice Wonderland",
      "createdAt": "2023-10-27T10:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUz..." // {{ALICE_TOKEN}}
  },
  "message": "User registered successfully"
}
```

### 1.2 Login Alice
**Endpoint:** `POST /api/auth/login`  
**Description:** Alice logs in to get her access token.

**Request:**
```json
// POST /api/auth/login
{
  "email": "alice@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user-uuid-alice",
      "username": "alice_wonder",
      "email": "alice@example.com",
      "fullName": "Alice Wonderland"
    },
    "token": "eyJhbGciOiJIUz..." // Store this as {{ALICE_TOKEN}}
  },
  "message": "Login successful"
}
```

### 1.3 Register & Login Bob
*(Repeat the steps above for Bob)*

**Request (Register):**
```json
// POST /api/auth/register
{
  "username": "bob_builder",
  "email": "bob@example.com",
  "password": "password123",
  "fullName": "Bob The Builder"
}
```
*Bob receives `{{BOB_TOKEN}}` and has ID `user-uuid-bob`.*

---

## 2. User Management 

### 2.1 Alice Updates Her Profile
**Endpoint:** `PUT /api/users/me`  
**Description:** Alice adds a bio to her profile.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
```json
// PUT /api/users/me
{
  "bio": "Lover of code and coffee ",
  "fullName": "Alice W."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "user-uuid-alice",
    "username": "alice_wonder",
    "email": "alice@example.com",
    "fullName": "Alice W.",
    "bio": "Lover of code and coffee ",
    "updatedAt": "2023-10-27T10:05:00.000Z"
  },
  "message": "Profile updated successfully"
}
```

### 2.2 Alice Searches for Bob
**Endpoint:** `GET /api/users/search`  
**Description:** Alice searches for "bob" to find him.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **Query:** `?q=bob`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "user-uuid-bob",
      "username": "bob_builder",
      "fullName": "Bob The Builder",
      "bio": null
    }
  ],
  "count": 1
}
```

### 2.3 Alice Views Bob's Profile
**Endpoint:** `GET /api/users/:userId`  
**Description:** Alice views the full profile of Bob using his ID found in search.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:userId` = `user-uuid-bob`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "user-uuid-bob",
    "username": "bob_builder",
    "fullName": "Bob The Builder",
    "bio": null,
    "createdAt": "2023-10-27T10:02:00.000Z"
  }
}
```

---

## 3. Direct Messages 

### 3.1 Alice Sends a Message to Bob
**Endpoint:** `POST /api/messages`  
**Description:** Alice sends "Hello Bob!" to Bob.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
```json
// POST /api/messages
{
  "content": "Hello Bob! Long time no see.",
  "receiverId": "user-uuid-bob"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "msg-uuid-1",
    "content": "Hello Bob! Long time no see.",
    "senderId": "user-uuid-alice",
    "receiverId": "user-uuid-bob",
    "groupId": null,
    "createdAt": "2023-10-27T10:10:00.000Z",
    "sender": {
      "id": "user-uuid-alice",
      "username": "alice_wonder",
      "fullName": "Alice W."
    }
  }
}
```

### 3.2 Bob Checks Messages from Alice
**Endpoint:** `GET /api/messages/user/:userId`  
**Description:** Bob fetches his conversation history with Alice.

**Request:**
- **Headers:** `Authorization: Bearer {{BOB_TOKEN}}`
- **URL Parameter:** `:userId` = `user-uuid-alice`

**Response:**
```json
{
  "success": true,
  "data": {
    "messages": [
      {
        "id": "msg-uuid-1",
        "content": "Hello Bob! Long time no see.",
        "senderId": "user-uuid-alice",
        "receiverId": "user-uuid-bob",
        "createdAt": "2023-10-27T10:10:00.000Z",
        "sender": {
          "id": "user-uuid-alice",
          "username": "alice_wonder",
          "fullName": "Alice W."
        }
      }
    ],
    "pagination": { "page": 1, "limit": 50, "total": 1, "totalPages": 1, "hasMore": false }
  }
}
```

### 3.3 Alice Edits Her Message
**Endpoint:** `PUT /api/messages/:messageId`  
**Description:** Alice fixes a typo in her message.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:messageId` = `msg-uuid-1`
```json
// PUT /api/messages/msg-uuid-1
{
  "content": "Hello Bob! Long time no see. How are you?"
}
```

### 3.4 Alice Deletes Her Message
**Endpoint:** `DELETE /api/messages/:messageId`  
**Description:** Alice decides to delete the message.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:messageId` = `msg-uuid-1`

---

## 4. Groups 👥

### 4.1 Alice Creates a Group
**Endpoint:** `POST /api/groups`  
**Description:** Alice creates a group named "Dev Team" and adds Bob.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
```json
// POST /api/groups
{
  "name": "Dev Team",
  "description": "Official chat for developers",
  "memberIds": ["user-uuid-bob"]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "group-uuid-1",
    "name": "Dev Team",
    "description": "Official chat for developers",
    "createdBy": "user-uuid-alice",
    "members": [
      { "user": { "id": "user-uuid-alice", "username": "alice_wonder" } },
      { "user": { "id": "user-uuid-bob", "username": "bob_builder" } }
    ]
  },
  "message": "Group created successfully"
}
```

### 4.2 Alice Lists Her Groups
**Endpoint:** `GET /api/groups`  
**Description:** Alice sees all the groups she belongs to.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "group-uuid-1",
      "name": "Dev Team",
      "description": "Official chat for developers",
      "messageCount": 0,
      "memberCount": 2
    }
  ],
  "count": 1
}
```

### 4.3 Alice Gets Group Details
**Endpoint:** `GET /api/groups/:groupId`  
**Description:** Alice gets detailed information about the "Dev Team" group.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:groupId` = `group-uuid-1`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "group-uuid-1",
    "name": "Dev Team",
    "description": "Official chat for developers",
    "createdBy": "user-uuid-alice",
    "members": [
      { "id": "mem-1", "user": { "username": "alice_wonder" } },
      { "id": "mem-2", "user": { "username": "bob_builder" } }
    ]
  }
}
```

### 4.4 Bob Sends a Message to the Group
**Endpoint:** `POST /api/messages`  
**Description:** Bob sends a message to the "Dev Team" group.

**Request:**
- **Headers:** `Authorization: Bearer {{BOB_TOKEN}}`
```json
// POST /api/messages
{
  "content": "Hey everyone! Ready for the sprint?",
  "groupId": "group-uuid-1"
}
```

### 4.5 Alice Reads Group Messages
**Endpoint:** `GET /api/groups/:groupId/messages`  
**Description:** Alice fetches the chat history of the group.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:groupId` = `group-uuid-1`

**Response:**
```json
{
  "success": true,
  "data": {
    "messages": [
      {
        "id": "msg-uuid-2",
        "content": "Hey everyone! Ready for the sprint?",
        "senderId": "user-uuid-bob",
        "groupId": "group-uuid-1",
        "sender": { "username": "bob_builder" }
      }
    ]
  }
}
```

### 4.6 Alice Adds Another Member (Charlie)
**Endpoint:** `POST /api/groups/:groupId/members`  
**Description:** Alice adds a new user, Charlie, to the group.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
```json
// POST /api/groups/group-uuid-1/members
{
  "memberIds": ["user-uuid-charlie"]
}
```

### 4.7 Alice Removes Bob from the Group
**Endpoint:** `DELETE /api/groups/:groupId/members/:userId`  
**Description:** Alice removes Bob from the group.

**Request:**
- **Headers:** `Authorization: Bearer {{ALICE_TOKEN}}`
- **URL Parameter:** `:groupId` = `group-uuid-1`
- **URL Parameter:** `:userId` = `user-uuid-bob`

**Response:**
```json
{
  "success": true,
  "message": "Member removed successfully"
}
```
