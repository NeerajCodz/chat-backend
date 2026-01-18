const request = require('supertest');
const { app } = require('../src/server');
const supabase = require('../src/config/supabase');

describe('Users API', () => {
    let token;
    let userId;
    const testUser = {
        username: `user${Date.now()}`,
        email: `user_${Date.now()}@example.com`,
        password: 'Password123!',
        fullName: 'User API Test'
    };

    beforeAll(async () => {
        // Register and get token
        const res = await request(app)
            .post('/api/auth/register')
            .send(testUser);

        token = res.body.data.token;
        userId = res.body.data.user.id;
    });

    afterAll(async () => {
        await supabase.from('users').delete().ilike('email', 'user_%@example.com');
    });

    describe('GET /api/users/me', () => {
        it('should get current user profile', async () => {
            const res = await request(app)
                .get('/api/users/me')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.id).toBe(userId);
        });

        it('should fail without token', async () => {
            const res = await request(app).get('/api/users/me');
            expect(res.status).toBe(401);
        });
    });

    describe('PUT /api/users/me', () => {
        it('should update profile', async () => {
            const res = await request(app)
                .put('/api/users/me')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    fullName: 'Updated Name',
                    bio: 'New bio'
                });

            expect(res.status).toBe(200);
            expect(res.body.data.fullName).toBe('Updated Name');
            expect(res.body.data.bio).toBe('New bio');
        });
    });

    describe('GET /api/users/:userId', () => {
        it('should get user by id', async () => {
            const res = await request(app)
                .get(`/api/users/${userId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.data.username).toBe(testUser.username);
        });
    });

    describe('GET /api/users/search', () => {
        it('should search for users', async () => {
            const res = await request(app)
                .get('/api/users/search?q=User')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });
});
