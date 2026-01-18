const request = require('supertest');
const { app } = require('../src/server');
const supabase = require('../src/config/supabase');

describe('Auth API', () => {
    const testUser = {
        username: `testuser${Date.now()}`,
        email: `test_${Date.now()}@example.com`,
        password: 'Password123!',
        fullName: 'Test User'
    };

    afterAll(async () => {
        // Cleanup: Delete test users from database
        await supabase.from('users').delete().ilike('email', 'test_%@example.com');
    });

    describe('POST /api/auth/register', () => {
        it('should register a new user successfully', async () => {
            const res = await request(app)
                .post('/api/auth/register')
                .send(testUser);

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.user.username).toBe(testUser.username);
            expect(res.body.data).toHaveProperty('token');
        });

        it('should fail to register with an existing email', async () => {
            const res = await request(app)
                .post('/api/auth/register')
                .send(testUser);

            expect(res.status).toBe(409);
            expect(res.body.success).toBe(false);
            expect(res.body.error.code).toBe('EMAIL_TAKEN');
        });

        it('should fail with invalid data', async () => {
            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    username: 'ui',
                    email: 'invalid-email',
                    password: '123'
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });

    describe('POST /api/auth/login', () => {
        it('should login successfully with correct credentials', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: testUser.email,
                    password: testUser.password
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toHaveProperty('token');
        });

        it('should fail with incorrect password', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: testUser.email,
                    password: 'wrongpassword'
                });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
        });
    });
});
