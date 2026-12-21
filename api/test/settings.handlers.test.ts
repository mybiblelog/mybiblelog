import { describe, it, expect, vi } from 'vitest';

// deleteUserAccount delegates the actual deletion work to this helper; mock it
// so the failure branch (helper returns false -> InternalError) is testable
// without needing real repositories to fail.
const mockDeleteAccount = vi.fn(async (..._args: unknown[]) => true);
vi.mock('../http/helpers/delete-account', () => ({
  default: (...args: unknown[]) => mockDeleteAccount(...args),
}));

import { deleteUserAccount, updateSettings } from '../http/handlers/settings';
import { InternalError } from '../http/errors/internal-error';
import { ValidationError } from '../http/errors/validation-errors';
import { type HttpRequest, type RouteDependencies } from '../http/types';
import { type UserRecord, type UserSettingsRecord } from '../repositories/helpers/types';

/**
 * Pure unit tests for the settings handlers. For deleteUserAccount, the failure branch. The
 * success path (real deletion + cookie clearing + user actually gone) is
 * covered end-to-end in settings.test.ts; this covers the case where
 * `deleteAccount` reports failure, which the integration suite can't force.
 */

const verifiedUser = {
  id: '507f1f77bcf86cd799439011',
  email: 'user@example.com',
} as unknown as UserRecord;

const makeDeps = (): RouteDependencies => ({
  repositories: {} as RouteDependencies['repositories'],
  authenticate: async () => verifiedUser,
  emailService: {} as RouteDependencies['emailService'],
  rateLimiter: { check: async () => {} } as unknown as RouteDependencies['rateLimiter'],
});

const makeRequest = (overrides: Partial<HttpRequest> = {}): HttpRequest => ({
  method: 'DELETE',
  params: {},
  query: {},
  body: {},
  headers: {},
  ...overrides,
});

describe('settings handlers (unit)', () => {
  describe('deleteUserAccount', () => {
    it('throws InternalError when deleteAccount reports failure', async () => {
      mockDeleteAccount.mockResolvedValueOnce(false);
      const deps = makeDeps();
      await expect(deleteUserAccount(makeRequest(), deps)).rejects.toBeInstanceOf(InternalError);
    });

    it('succeeds and clears the auth cookie when deleteAccount reports success', async () => {
      mockDeleteAccount.mockResolvedValueOnce(true);
      const deps = makeDeps();
      const result = await deleteUserAccount(makeRequest(), deps);
      expect(result.status).toBe(200);
      expect(result.body).toEqual({ data: 1 });
      expect(result.cookies?.length).toBeGreaterThan(0);
    });
  });
});

/**
 * Unit tests for the reading-pair check in the settings PATCH handler: the
 * reading app must offer the reading translation, including when a patch
 * changes only one of the two and the other comes from the stored settings.
 */

const storedSettings: UserSettingsRecord = {
  dailyVerseCountGoal: 86,
  lookBackDate: '2026-01-01',
  preferredBibleVersion: 'NIV',
  preferredBibleApp: 'BLUELETTERBIBLE',
  startPage: 'start',
  passageNoteTagSortOrder: 'label:ascending',
  locale: 'en',
  includeDeuterocanonical: false,
};

const run = async (settings: Record<string, unknown>, stored: UserSettingsRecord = storedSettings) => {
  const update = vi.fn(async (_id: string, patch: Partial<UserSettingsRecord>) => ({ ...stored, ...patch }));
  const deps = {
    repositories: { users: { updateSettings: update } } as unknown as RouteDependencies['repositories'],
    authenticate: (async () => ({ id: 'user-1', settings: stored })) as unknown as RouteDependencies['authenticate'],
  } as RouteDependencies;
  const req: HttpRequest = { method: 'PATCH', params: {}, query: {}, headers: {}, body: { settings } };
  const result = updateSettings(req, deps);
  return { result, update };
};

describe('updateSettings handler: reading app and translation', () => {
  it('saves a supported pair', async () => {
    const { result, update } = await run({ preferredBibleApp: 'BIBLEGATEWAY', preferredBibleVersion: 'NABRE' });
    await expect(result).resolves.toMatchObject({ status: 200 });
    expect(update).toHaveBeenCalledWith('user-1', { preferredBibleApp: 'BIBLEGATEWAY', preferredBibleVersion: 'NABRE' });
  });

  it('rejects a pair the app doesn\'t offer', async () => {
    const { result, update } = await run({ preferredBibleApp: 'BLUELETTERBIBLE', preferredBibleVersion: 'NABRE' });
    await expect(result).rejects.toBeInstanceOf(ValidationError);
    expect(update).not.toHaveBeenCalled();
  });

  it('checks a new translation against the stored app', async () => {
    const { result } = await run({ preferredBibleVersion: 'NABRE' });
    await expect(result).rejects.toMatchObject({
      details: [{ code: 'version_not_offered_by_app', field: 'preferredBibleVersion' }],
    });
  });

  it('checks a new app against the stored translation', async () => {
    const { result } = await run({ preferredBibleApp: 'BLUELETTERBIBLE' }, { ...storedSettings, preferredBibleApp: null, preferredBibleVersion: 'NABRE' });
    await expect(result).rejects.toMatchObject({
      details: [{ code: 'version_not_offered_by_app', field: 'preferredBibleApp' }],
    });
  });

  it('accepts any translation with no app chosen, or with a single-edition app', async () => {
    await expect((await run({ preferredBibleApp: null, preferredBibleVersion: 'TPT' })).result).resolves.toMatchObject({ status: 200 });
    await expect((await run({ preferredBibleApp: 'USCCB', preferredBibleVersion: 'TPT' })).result).resolves.toMatchObject({ status: 200 });
  });

  it('leaves a stored unsupported pair alone when the patch doesn\'t touch it', async () => {
    const { result } = await run({ dailyVerseCountGoal: 100 }, { ...storedSettings, preferredBibleVersion: 'NABRE' });
    await expect(result).resolves.toMatchObject({ status: 200 });
  });

  it('rejects an unknown app', async () => {
    const { result } = await run({ preferredBibleApp: 'NOT_AN_APP' });
    await expect(result).rejects.toBeInstanceOf(ValidationError);
  });
});
