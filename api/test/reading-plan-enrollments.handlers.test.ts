import { describe, it, expect, vi } from 'vitest';
import {
  createReadingPlanEnrollment,
  deleteReadingPlanEnrollment,
  getReadingPlanEnrollment,
  updateReadingPlanEnrollment,
} from '../http/handlers/reading-plan-enrollments';
import { type HttpRequest, type RouteDependencies } from '../http/types';
import { type ReadingPlanEnrollmentRecord } from '../repositories/helpers/types';

/**
 * Pure unit tests for the enrollment handlers' validation and not-found
 * branches, using a fake repository. `reading-plan-enrollments.test.ts` covers
 * the same routes end-to-end through the whole app.
 */

const enrollmentId = '507f1f77bcf86cd799439011';
const body = { planId: 'gospels-30', startDate: '2026-03-01' };

const record = (
  input: Omit<ReadingPlanEnrollmentRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): ReadingPlanEnrollmentRecord => ({
  id: enrollmentId,
  ownerId: 'user-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...input,
});

type EnrollmentRepository = RouteDependencies['repositories']['readingPlanEnrollments'];

const makeDeps = (repository: Partial<EnrollmentRepository> = {}): RouteDependencies => ({
  repositories: {
    readingPlanEnrollments: {
      create: vi.fn(async (_owner, input) => record(input)),
      replace: vi.fn(async () => null),
      findByIdForOwner: vi.fn(async () => null),
      deleteByIdForOwner: vi.fn(async () => 0),
      ...repository,
    },
  } as unknown as RouteDependencies['repositories'],
  authenticate: (async () => ({ id: 'user-1' })) as unknown as RouteDependencies['authenticate'],
  emailService: {} as RouteDependencies['emailService'],
  rateLimiter: { check: async () => {} } as unknown as RouteDependencies['rateLimiter'],
});

const makeRequest = (overrides: Partial<HttpRequest> = {}): HttpRequest => ({
  method: 'POST',
  params: {},
  query: {},
  body,
  headers: {},
  ...overrides,
});

const expectBadRequest = async (promise: Promise<unknown>) => {
  await expect(promise).rejects.toMatchObject({ status: 400 });
};

describe('reading plan enrollment handlers (unit)', () => {
  it('creates an enrollment with active defaulting to true', async () => {
    const response = await createReadingPlanEnrollment(makeRequest(), makeDeps());
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { id: enrollmentId, planId: 'gospels-30', startDate: '2026-03-01', active: true },
    });
  });

  // Date validation needs dayjs's strict-parse plugin, which the running API
  // loads; `reading-plan-enrollments.test.ts` covers it end-to-end.
  it('rejects an unknown or missing plan id', async () => {
    await expectBadRequest(createReadingPlanEnrollment(makeRequest({ body: { ...body, planId: 'nope' } }), makeDeps()));
    await expectBadRequest(createReadingPlanEnrollment(makeRequest({ body: { startDate: '2026-03-01' } }), makeDeps()));
  });

  it('returns 404 for enrollments the user does not own', async () => {
    const deps = makeDeps();
    const params = { id: enrollmentId };
    await expect(getReadingPlanEnrollment(makeRequest({ method: 'GET', params }), deps)).rejects.toMatchObject({ status: 404 });
    await expect(updateReadingPlanEnrollment(makeRequest({ method: 'PATCH', params }), deps)).rejects.toMatchObject({ status: 404 });
    await expect(deleteReadingPlanEnrollment(makeRequest({ method: 'DELETE', params }), deps)).rejects.toMatchObject({ status: 404 });
  });
});
