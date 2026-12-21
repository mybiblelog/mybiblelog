import { describe, it, expect } from 'vitest';
import { requestApi, createTestUser, deleteTestUser } from './helpers';

const enrollment = { planId: 'gospels-30', startDate: '2026-03-01', active: true };
const path = '/api/reading-plan-enrollments';

describe('reading-plan-enrollments.test.js', () => {
  it('protected', async () => {
    const response = await requestApi.get(path);
    expect(response.status).toBe(401);
  });

  it('supports create, read, update and delete', async () => {
    const testUser = await createTestUser();
    const auth = `Bearer ${testUser.token}`;
    try {
      const created = await requestApi.post(path).set('Authorization', auth).send(enrollment);
      expect(created.status).toBe(200);
      expect(created.body.data).toMatchObject(enrollment);
      const { id } = created.body.data;

      const list = await requestApi.get(path).set('Authorization', auth);
      expect(list.body.data).toHaveLength(1);

      const restarted = await requestApi.patch(`${path}/${id}`).set('Authorization', auth)
        .send({ ...enrollment, startDate: '2026-04-01', active: false });
      expect(restarted.status).toBe(200);
      expect(restarted.body.data).toMatchObject({ id, startDate: '2026-04-01', active: false });

      const deleted = await requestApi.delete(`${path}/${id}`).set('Authorization', auth);
      expect(deleted.status).toBe(200);
      const missing = await requestApi.get(`${path}/${id}`).set('Authorization', auth);
      expect(missing.status).toBe(404);
    }
    finally {
      await deleteTestUser(testUser);
    }
  });

  it("does not expose another user's enrollments", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    try {
      const created = await requestApi.post(path).set('Authorization', `Bearer ${owner.token}`).send(enrollment);
      const { id } = created.body.data;
      const otherAuth = `Bearer ${other.token}`;
      expect((await requestApi.get(`${path}/${id}`).set('Authorization', otherAuth)).status).toBe(404);
      expect((await requestApi.patch(`${path}/${id}`).set('Authorization', otherAuth).send(enrollment)).status).toBe(404);
      expect((await requestApi.delete(`${path}/${id}`).set('Authorization', otherAuth)).status).toBe(404);
      expect((await requestApi.get(path).set('Authorization', otherAuth)).body.data).toEqual([]);
    }
    finally {
      await deleteTestUser(owner);
      await deleteTestUser(other);
    }
  });

  it('rejects an unknown plan and a bad start date', async () => {
    const testUser = await createTestUser();
    const auth = `Bearer ${testUser.token}`;
    try {
      expect((await requestApi.post(path).set('Authorization', auth).send({ ...enrollment, planId: 'nope' })).status).toBe(400);
      expect((await requestApi.post(path).set('Authorization', auth).send({ ...enrollment, startDate: '2026-13-01' })).status).toBe(400);
    }
    finally {
      await deleteTestUser(testUser);
    }
  });
});
