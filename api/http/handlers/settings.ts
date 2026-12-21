import { isVersionSupportedByApp } from '@mybiblelog/shared';
import { type UserSettingsRecord } from '../../repositories/helpers/types';
import { ValidationError } from '../errors/validation-errors';
import { ApiErrorDetailCode } from '../errors/error-codes';
import deleteAccount from '../helpers/delete-account';
import { InternalError } from '../errors/internal-error';
import { validate } from '../../validation/validate';
import { settingsUpdateBodySchema } from '../../validation/schemas/user-settings';
import { clearAuthCookie } from '../helpers/auth-cookie';
import { type RouteHandler } from '../types';

/**
 * Framework-agnostic settings handlers.
 *
 * Each handler is a pure function of `(request, dependencies)`: it authenticates
 * through the injected `authenticate`, talks to the injected repositories, and
 * returns a normalized result. Account deletion describes its cookie intent in
 * the result (`clearAuthCookie`) rather than touching a framework `res`.
 */

// GET /settings - Get the current user's settings
export const getSettings: RouteHandler = async (req, deps) => {
  const currentUser = await deps.authenticate(req);
  return { status: 200, body: { data: currentUser.settings } };
};

// PATCH /settings - Update the current user's settings
export const updateSettings: RouteHandler = async (req, deps) => {
  const currentUser = await deps.authenticate(req);
  const { body } = validate(req, { body: settingsUpdateBodySchema });
  // `settings` is a validated partial containing only the provided, known
  // keys; updateSettings ignores any that are undefined.
  const patch: Partial<UserSettingsRecord> = body.settings;
  assertReadingPairSupported(currentUser.settings, patch);
  const updatedSettings = await deps.repositories.users.updateSettings(currentUser.id, patch);
  return { status: 200, body: { data: updatedSettings } };
};

/**
 * Rejects a patch that would leave the reading app unable to open the reading
 * translation, checking a patch of one against the stored value of the other.
 * Pairs saved before this check existed are left as they are until changed.
 */
const assertReadingPairSupported = (current: UserSettingsRecord, patch: Partial<UserSettingsRecord>) => {
  if (patch.preferredBibleApp === undefined && patch.preferredBibleVersion === undefined) { return; }
  const preferredBibleApp = patch.preferredBibleApp !== undefined ? patch.preferredBibleApp : current.preferredBibleApp;
  const preferredBibleVersion = patch.preferredBibleVersion ?? current.preferredBibleVersion;
  if (preferredBibleApp === null || isVersionSupportedByApp(preferredBibleApp, preferredBibleVersion)) { return; }
  throw new ValidationError([{
    code: ApiErrorDetailCode.VersionNotOfferedByApp,
    field: patch.preferredBibleVersion !== undefined ? 'preferredBibleVersion' : 'preferredBibleApp',
    properties: { preferredBibleApp, preferredBibleVersion },
  }]);
};

// DELETE /settings/account - Delete the account and all associated data
export const deleteUserAccount: RouteHandler = async (req, deps) => {
  const currentUser = await deps.authenticate(req);
  const success = await deleteAccount(currentUser.email);
  if (!success) {
    throw new InternalError();
  }
  // Clear the auth cookie on account deletion.
  return { status: 200, body: { data: 1 }, cookies: [clearAuthCookie()] };
};
