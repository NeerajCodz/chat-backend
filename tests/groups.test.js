const request = require('supertest');
const { app } = require('../src/server');
const supabase = require('../src/config/supabase');

describe('Groups API', () => {
    let token;
    let userId;
    let groupId;

    beforeAll(async () => {
        const user = { username: `gu${Date.now()}`, email: `gu_${Date.now()}@example.com`, password: 'Password123!', fullName: 'Group User' };
        const res = await request(app).post('/api/auth/register').send(user);
        token = res.body.data.token;
        userId = res.body.data.user.id;
    });

    afterAll(async () => {
        await supabase.from('users').delete().ilike('email', 'gu_%@example.com');
    });

    describe('POST /api/groups', () => {
        it('should create a group successfully', async () => {
            const res = await request(app)
                .post('/api/groups')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Test Group',
                    description: 'A test group',
                    memberIds: [userId]
                });

            expect(res.status).toBe(201);
            expect(res.body.data.name).toBe('Test Group');
            groupId = res.body.data.id;
        });
    });

    describe('GET /api/groups', () => {
        it('should get all groups the user is a member of', async () => {
            const res = await request(app)
                .get('/api/groups')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.data.length).toBeGreaterThanOrEqual(1);
        });
    });

    describe('GET /api/groups/:groupId', () => {
        it('should get group details', async () => {
            const res = await request(app)
                .get(`/api/groups/${groupId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.data.name).toBe('Test Group');
        });
    });

    describe('POST /api/groups/:groupId/members', () => {
        it('should add a member', async () => {
            const res = await request(app)
                .post(`/api/groups/${groupId}/members`)
                .set('Authorization', `Bearer ${token}`)
                .send({ memberIds: [userId] });

            expect([200, 201, 409]).toContain(res.status);
        });
    });

    describe('DELETE /api/groups/:groupId/members/:userId', () => {
        it('should remove a member (leave)', async () => {
            const res = await request(app)
                .delete(`/api/groups/${groupId}/members/${userId}`)
                .set('Authorization', `Bearer ${token}`);

            expect([200, 403]).toContain(res.status);
        });
    });
});
