const request = require('supertest');
const { app } = require('../src/server');
const supabase = require('../src/config/supabase');

describe('Messages API', () => {
    let token1, token2;
    let user1Id, user2Id;
    let messageId;

    beforeAll(async () => {
        // Create two test users
        const u1 = { username: `u1${Date.now()}`, email: `u1_${Date.now()}@example.com`, password: 'Password123!', fullName: 'User 1' };
        const u2 = { username: `u2${Date.now()}`, email: `u2_${Date.now()}@example.com`, password: 'Password123!', fullName: 'User 2' };

        const res1 = await request(app).post('/api/auth/register').send(u1);
        const res2 = await request(app).post('/api/auth/register').send(u2);

        token1 = res1.body.data.token;
        user1Id = res1.body.data.user.id;
        token2 = res2.body.data.token;
        user2Id = res2.body.data.user.id;
    });

    afterAll(async () => {
        await supabase.from('users').delete().or(`email.ilike.u1_%@example.com,email.ilike.u2_%@example.com`);
    });

    describe('POST /api/messages', () => {
        it('should send a private message', async () => {
            const res = await request(app)
                .post('/api/messages')
                .set('Authorization', `Bearer ${token1}`)
                .send({
                    content: 'Hello User 2!',
                    receiverId: user2Id
                });

            expect(res.status).toBe(201);
            expect(res.body.data.content).toBe('Hello User 2!');
            messageId = res.body.data.id;
        });

        it('should fail with missing content', async () => {
            const res = await request(app)
                .post('/api/messages')
                .set('Authorization', `Bearer ${token1}`)
                .send({
                    receiverId: user2Id
                });

            expect(res.status).toBe(400);
        });
    });

    describe('GET /api/messages/user/:userId', () => {
        it('should get conversation with a user', async () => {
            const res = await request(app)
                .get(`/api/messages/user/${user2Id}`)
                .set('Authorization', `Bearer ${token1}`);

            expect(res.status).toBe(200);
            expect(res.body.data.messages.length).toBeGreaterThanOrEqual(1);
        });
    });

    describe('GET /api/messages/conversations', () => {
        it('should get list of recent conversations', async () => {
            const res = await request(app)
                .get('/api/messages/conversations')
                .set('Authorization', `Bearer ${token1}`);

            expect(res.status).toBe(200);
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('PUT /api/messages/:messageId', () => {
        it('should edit a message', async () => {
            const res = await request(app)
                .put(`/api/messages/${messageId}`)
                .set('Authorization', `Bearer ${token1}`)
                .send({
                    content: 'Hello User 2! (edited)'
                });

            expect(res.status).toBe(200);
            expect(res.body.data.content).toBe('Hello User 2! (edited)');
        });
    });

    describe('DELETE /api/messages/:messageId', () => {
        it('should delete a message', async () => {
            const res = await request(app)
                .delete(`/api/messages/${messageId}`)
                .set('Authorization', `Bearer ${token1}`);

            expect(res.status).toBe(200);
        });
    });
});
