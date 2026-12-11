import { describe, it, expect } from 'vitest';
import { requestApi, createTestUser, createTestAdmin, deleteTestUser, type TestUser } from './helpers';

// Bypasses the per-IP rate limit on POST /api/feedback so these tests don't
// flake against the limit shared with feedback.test.ts.
const testBypassSecret = process.env.TEST_BYPASS_SECRET;

describe('admin.test.js', () => {
  describe('GET /api/admin/feedback is protected', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/feedback');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/feedback')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });
  });

  describe('GET /api/admin/feedback', () => {
    it('admin can list open feedback (default)', async () => {
      const admin = await createTestAdmin();
      try {
        const submitResponse = await requestApi
          .post('/api/feedback')
          .set('x-test-bypass-secret', testBypassSecret!)
          .send({ email: 'inbox-test@example.com', kind: 'bug', message: 'Inbox test feedback' });
        const feedbackId = submitResponse.body.data._id;

        const response = await requestApi
          .get('/api/admin/feedback')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body.data.some((f: { _id: string }) => f._id === feedbackId)).toBe(true);
        expect(response.body.data[0]).toHaveProperty('status');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('archived feedback is excluded from open/resolved and included when filtering by archived', async () => {
      const admin = await createTestAdmin();
      try {
        const submitResponse = await requestApi
          .post('/api/feedback')
          .set('x-test-bypass-secret', testBypassSecret!)
          .send({ email: 'archive-test@example.com', kind: 'bug', message: 'Archive test feedback' });
        const feedbackId = submitResponse.body.data._id;

        await requestApi
          .patch(`/api/admin/feedback/${feedbackId}`)
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ status: 'archived' });

        const openResponse = await requestApi
          .get('/api/admin/feedback')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(openResponse.body.data.some((f: { _id: string }) => f._id === feedbackId)).toBe(false);

        const archiveResponse = await requestApi
          .get('/api/admin/feedback?status=archived')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(archiveResponse.body.data.some((f: { _id: string }) => f._id === feedbackId)).toBe(true);
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('filters by the status query param', async () => {
      const admin = await createTestAdmin();
      try {
        const submitResponse = await requestApi
          .post('/api/feedback')
          .set('x-test-bypass-secret', testBypassSecret!)
          .send({ email: 'resolved-test@example.com', kind: 'bug', message: 'Resolved filter test feedback' });
        const feedbackId = submitResponse.body.data._id;

        await requestApi
          .patch(`/api/admin/feedback/${feedbackId}`)
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ status: 'resolved' });

        const openResponse = await requestApi
          .get('/api/admin/feedback?status=open')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(openResponse.body.data.some((f: { _id: string }) => f._id === feedbackId)).toBe(false);

        const resolvedResponse = await requestApi
          .get('/api/admin/feedback?status=resolved')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(resolvedResponse.body.data.some((f: { _id: string }) => f._id === feedbackId)).toBe(true);
      }
      finally {
        await deleteTestUser(admin);
      }
    });
  });

  describe('PATCH /api/admin/feedback/:id', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .patch('/api/admin/feedback/507f1f77bcf86cd799439011')
        .send({ status: 'resolved' });
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .patch('/api/admin/feedback/507f1f77bcf86cd799439011')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ status: 'resolved' });
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('returns 404 for a non-existent feedback id', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .patch('/api/admin/feedback/507f1f77bcf86cd799439011')
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ status: 'resolved' });
        expect(response.status).toBe(404);
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('admin can resolve feedback', async () => {
      const admin = await createTestAdmin();
      try {
        const submitResponse = await requestApi
          .post('/api/feedback')
          .set('x-test-bypass-secret', testBypassSecret!)
          .send({ email: 'resolve-test@example.com', kind: 'bug', message: 'Resolve test feedback' });
        const feedbackId = submitResponse.body.data._id;

        const response = await requestApi
          .patch(`/api/admin/feedback/${feedbackId}`)
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ status: 'resolved' });
        expect(response.status).toBe(200);
        expect(response.body.data.status).toBe('resolved');
      }
      finally {
        await deleteTestUser(admin);
      }
    });
  });

  describe('DELETE /api/admin/feedback/:id', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .delete('/api/admin/feedback/507f1f77bcf86cd799439011');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .delete('/api/admin/feedback/507f1f77bcf86cd799439011')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('returns 404 for a non-existent feedback id', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .delete('/api/admin/feedback/507f1f77bcf86cd799439011')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(404);
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('admin can delete feedback', async () => {
      const admin = await createTestAdmin();
      try {
        const submitResponse = await requestApi
          .post('/api/feedback')
          .set('x-test-bypass-secret', testBypassSecret!)
          .send({ email: 'delete-test@example.com', kind: 'bug', message: 'Delete test feedback' });
        const feedbackId = submitResponse.body.data._id;

        const deleteResponse = await requestApi
          .delete(`/api/admin/feedback/${feedbackId}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(deleteResponse.status).toBe(200);
        expect(deleteResponse.body.data).toBe(1);

        const secondDeleteResponse = await requestApi
          .delete(`/api/admin/feedback/${feedbackId}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(secondDeleteResponse.status).toBe(404);
      }
      finally {
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/reports/user-engagement/past-week is protected', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/reports/user-engagement/past-week');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });
  });

  describe('GET /api/admin/users is protected', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/users');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });
  });

  describe('GET /api/admin/users/:email is protected', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/users/test@example.com');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });
  });

  describe('DELETE /api/admin/users/:email is protected', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .delete('/api/admin/users/test@example.com');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .delete('/api/admin/users/test@example.com')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('admin cannot delete their own account', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .delete(`/api/admin/users/${admin.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
        expect(response.body).not.toHaveProperty('data');
        expect(response.body.error.code).toBe('invalid_request');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('admin can delete a user', async () => {
      const testUser = await createTestUser();
      const admin = await createTestAdmin();
      try {
        // First verify the user exists
        const getUserResponse = await requestApi
          .get(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(getUserResponse.status).toBe(200);

        // Delete the user
        const deleteResponse = await requestApi
          .delete(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(deleteResponse.status).toBe(200);
        expect(deleteResponse.body).toHaveProperty('data');
        expect(deleteResponse.body).not.toHaveProperty('error');
        expect(deleteResponse.body.data).toBe(1);

        // Verify the user no longer exists
        const getDeletedUserResponse = await requestApi
          .get(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(getDeletedUserResponse.status).toBe(404);
        expect(getDeletedUserResponse.body).toHaveProperty('error');
        expect(getDeletedUserResponse.body).not.toHaveProperty('data');
      }
      finally {
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/reports/user-engagement/past-week', () => {
    it('admin can view user engagement data', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBe(7); // Last 7 days
        expect(response.body.data[0]).toHaveProperty('date');
        expect(response.body.data[0]).toHaveProperty('newUserAccounts');
        expect(response.body.data[0].newUserAccountsByPlatform).toEqual({
          web: expect.any(Number),
          android: expect.any(Number),
          ios: expect.any(Number),
        });
        expect(response.body.data[0]).toHaveProperty('usersWithLogEntry');
        expect(response.body.data[0]).toHaveProperty('usersWithNote');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('adding a log entry for today increments today\'s count only', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).usersWithLogEntry;

        // Add a log entry
        await requestApi
          .post('/api/log-entries')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            date: today,
            startVerseId: 101001001,
            endVerseId: 101001005,
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).usersWithLogEntry;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('adding a log entry for a previous date increments yesterday\'s count only', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const yesterday = Temporal.Now.plainDateISO('UTC').subtract({ days: 1 }).toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === yesterday).usersWithLogEntry;

        // Add a log entry
        await requestApi
          .post('/api/log-entries')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            date: yesterday,
            startVerseId: 101001001,
            endVerseId: 101001005,
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === yesterday).usersWithLogEntry;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('adding two log entries for the same date counts as one', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).usersWithLogEntry;

        // Add two log entries
        await requestApi
          .post('/api/log-entries')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            date: today,
            startVerseId: 101001001,
            endVerseId: 101001005,
          });

        await requestApi
          .post('/api/log-entries')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            date: today,
            startVerseId: 101001006,
            endVerseId: 101001010,
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).usersWithLogEntry;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('adding a log entry for a date outside the past 7 days does not increment any counts', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const oldDate = Temporal.Now.plainDateISO('UTC').subtract({ days: 8 }).toString();

        // Add a log entry
        await requestApi
          .post('/api/log-entries')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            date: oldDate,
            startVerseId: 101001001,
            endVerseId: 101001005,
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);

        expect(updatedResponse.body.data).toEqual(initialResponse.body.data);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('adding a note for today increments today\'s count', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).usersWithNote;

        // Add a note
        await requestApi
          .post('/api/passage-notes')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            content: 'Test note',
            passages: [{ startVerseId: 101001001, endVerseId: 101001005 }],
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).usersWithNote;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('adding two notes for the same date counts as one', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).usersWithNote;

        // Add two notes
        await requestApi
          .post('/api/passage-notes')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            content: 'Test note 1',
            passages: [{ startVerseId: 101001001, endVerseId: 101001005 }],
          });

        await requestApi
          .post('/api/passage-notes')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({
            content: 'Test note 2',
            passages: [{ startVerseId: 101001006, endVerseId: 101001010 }],
          });

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).usersWithNote;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('creating a new user account today increments today\'s count', async () => {
      const admin = await createTestAdmin();
      let testUser: TestUser | undefined;
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).newUserAccounts;

        // Create a new user
        testUser = await createTestUser();

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).newUserAccounts;

        expect(updatedCount).toBe(initialCount + 1);
      }
      finally {
        if (testUser) await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('deleting a user account decrements the count', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        // Get initial counts
        const initialResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const today = Temporal.Now.plainDateISO('UTC').toString();
        const initialCount = initialResponse.body.data.find((d: { date: string }) => d.date === today).newUserAccounts;

        // Delete the user
        await requestApi
          .delete(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);

        // Get updated counts
        const updatedResponse = await requestApi
          .get('/api/admin/reports/user-engagement/past-week')
          .set('Authorization', `Bearer ${admin.token}`);
        const updatedCount = updatedResponse.body.data.find((d: { date: string }) => d.date === today).newUserAccounts;

        expect(updatedCount).toBe(initialCount - 1);
      }
      finally {
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/users', () => {
    it('admin can list users', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('meta');
        expect(response.body).not.toHaveProperty('error');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0]).toHaveProperty('email');
        expect(response.body.data[0]).toHaveProperty('createdAt');
        expect(response.body.meta).toHaveProperty('pagination');
        expect(response.body.meta.pagination).toHaveProperty('offset');
        expect(response.body.meta.pagination).toHaveProperty('limit');
        expect(response.body.meta.pagination).toHaveProperty('size');
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('admin can search users by email', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users?searchText=${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBe(1);
        expect(response.body.data[0].email).toBe(testUser.email);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('admin can sort users by email', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users?sortOn=email&sortDirection=ascending')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBeGreaterThan(1);
        const emails = response.body.data.map((user: { email: string }) => user.email);
        const sortedEmails = [...emails].sort();
        expect(emails).toEqual(sortedEmails);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('admin can sort users by email descending', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users?sortOn=email&sortDirection=descending')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBeGreaterThan(1);
        const emails = response.body.data.map((user: { email: string }) => user.email);
        const sortedEmails = [...emails].sort().reverse();
        expect(emails).toEqual(sortedEmails);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('admin can sort users by createdAt ascending', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users?sortOn=createdAt&sortDirection=ascending')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBeGreaterThan(1);
        const createdAt = response.body.data.map((user: { createdAt: string }) => user.createdAt);
        const sortedCreatedAt = [...createdAt].sort();
        expect(createdAt).toEqual(sortedCreatedAt);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('admin can sort users by createdAt descending', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users?sortOn=createdAt&sortDirection=descending')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBeGreaterThan(1);
        const createdAt = response.body.data.map((user: { createdAt: string }) => user.createdAt);
        const sortedCreatedAt = [...createdAt].sort().reverse();
        expect(createdAt).toEqual(sortedCreatedAt);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('admin can limit the number of users returned', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users?limit=1')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data.length).toBe(1);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('admin can offset the users returned', async () => {
      const admin = await createTestAdmin();
      const testUser1 = await createTestUser();
      const testUser2 = await createTestUser();
      try {
        // Get initial results
        const response = await requestApi
          .get('/api/admin/users')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        const initialResults = response.body.data;

        // Get offset results
        const updatedResponse = await requestApi
          .get('/api/admin/users?offset=1')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(updatedResponse.status).toBe(200);
        expect(updatedResponse.body).toHaveProperty('data');
        expect(updatedResponse.body).not.toHaveProperty('error');

        // Expect to skip the first user
        expect(updatedResponse.body.data[0].email).toBe(initialResults[1].email);
      }
      finally {
        await deleteTestUser(testUser1);
        await deleteTestUser(testUser2);
        await deleteTestUser(admin);
      }
    });

    it('rejects a non-numeric limit', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/users?limit=abc')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
        expect(response.body).not.toHaveProperty('data');
        expect(response.body.error.code).toBe('invalid_request');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('rejects a zero limit', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/users?limit=0')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
        expect(response.body).not.toHaveProperty('data');
        expect(response.body.error.code).toBe('invalid_request');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('rejects a negative limit', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/users?limit=-1')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
        expect(response.body).not.toHaveProperty('data');
        expect(response.body.error.code).toBe('invalid_request');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('rejects a non-numeric offset', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/users?offset=abc')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
        expect(response.body).not.toHaveProperty('data');
        expect(response.body.error.code).toBe('invalid_request');
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('admin can get the total number of users', async () => {
      const admin = await createTestAdmin();
      let testUser: TestUser | undefined;
      try {
        let size = 0;
        const response = await requestApi
          .get('/api/admin/users?size=true')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('meta');
        expect(response.body.meta).toHaveProperty('pagination');
        expect(response.body.meta.pagination).toHaveProperty('size');
        size = response.body.meta.pagination.size;

        // Create a new user
        testUser = await createTestUser();

        // Get updated size
        const updatedResponse = await requestApi
          .get('/api/admin/users?size=true')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(updatedResponse.status).toBe(200);
        expect(updatedResponse.body).toHaveProperty('meta');
        expect(updatedResponse.body.meta).toHaveProperty('pagination');
        expect(updatedResponse.body.meta.pagination).toHaveProperty('size');
        expect(updatedResponse.body.meta.pagination.size).toBe(size + 1);
      }
      finally {
        if (testUser) await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/users/:email', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/users/test@example.com');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users/test@example.com')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('admin can view any user\'s data', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users/${testUser.email}`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        expect(response.body.data).toHaveProperty('email');
        expect(response.body.data.email).toBe(testUser.email);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/users/:email/stats', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/users/test@example.com/stats');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users/test@example.com/stats')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('returns 404 for a non-existent user', async () => {
      const admin = await createTestAdmin();
      try {
        const response = await requestApi
          .get('/api/admin/users/nonexistent@example.com/stats')
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(404);
      }
      finally {
        await deleteTestUser(admin);
      }
    });

    it('admin can view stats for a user', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users/${testUser.email}/stats`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        const { data } = response.body;
        expect(data).toHaveProperty('joinDate');
        expect(data).toHaveProperty('logEntryCount');
        expect(data).toHaveProperty('noteCount');
        expect(data).toHaveProperty('feedbackCount');
        expect(data).toHaveProperty('lastLogEntryDate');
        expect(data).toHaveProperty('lastNoteDate');
        expect(typeof data.logEntryCount).toBe('number');
        expect(typeof data.noteCount).toBe('number');
        expect(typeof data.feedbackCount).toBe('number');
        expect(data.lastLogEntryDate).toBeNull();
        expect(data.lastNoteDate).toBeNull();
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });
  });

  describe('GET /api/admin/users/:email/login', () => {
    it('unauthenticated users get 401', async () => {
      const response = await requestApi
        .get('/api/admin/users/test@example.com/login');
      expect(response.status).toBe(401);
    });

    it('authenticated non-admin users get 403', async () => {
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get('/api/admin/users/test@example.com/login')
          .set('Authorization', `Bearer ${testUser.token}`);
        expect(response.status).toBe(403);
      }
      finally {
        await deleteTestUser(testUser);
      }
    });

    it('admin can get a token to login as another user', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users/${testUser.email}/login`)
          .set('Authorization', `Bearer ${admin.token}`);
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('data');
        expect(response.body).not.toHaveProperty('error');
        // expect token in response body
        expect(response.body.data).toHaveProperty('token');
        expect(typeof response.body.data.token).toBe('string');
        // expect cookie to be set in header
        expect(response.headers['set-cookie']).toBeDefined();
        expect(response.headers['set-cookie']?.[0]).toContain('auth_token=');

        // Verify the token can be used to perform authenticated requests
        const token = response.body.data.token;
        const userResponse = await requestApi
          .get('/api/auth/user')
          .set('Authorization', `Bearer ${token}`);
        expect(userResponse.status).toBe(200);
        expect(userResponse.body).toHaveProperty('data');
        expect(userResponse.body).not.toHaveProperty('error');
        expect(userResponse.body.data).toHaveProperty('user');
        expect(userResponse.body.data.user).not.toBeNull();
        expect(userResponse.body.data.user.email).toBe(testUser.email);
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });

    it('omits the token from the body for web callers, but still sets the cookie', async () => {
      const admin = await createTestAdmin();
      const testUser = await createTestUser();
      try {
        const response = await requestApi
          .get(`/api/admin/users/${testUser.email}/login`)
          .set('Authorization', `Bearer ${admin.token}`)
          .set('X-Platform', 'web');
        expect(response.status).toBe(200);
        expect(response.body.data).not.toHaveProperty('token');
        expect(response.headers['set-cookie']?.[0]).toContain('auth_token=');
      }
      finally {
        await deleteTestUser(testUser);
        await deleteTestUser(admin);
      }
    });
  });
});
