import { type RouteHandler } from '../types';
import checkTestBypass from '../helpers/check-test-bypass';
import { isTestAdminSeamEnabled } from '../helpers/test-admin-seam';
import { NotFoundError } from '../errors/http-errors';
import { validate } from '../../validation/validate';
import { testMakeAdminBodySchema } from '../../validation/schemas/test-make-admin';

/**
 * Test-only seam granting admin to an existing test account.
 *
 * The live-server tests normally promote admins by writing to the API's
 * database from the test process. With `DATA_STORE=memory` the data lives in
 * the API process, so they promote through this endpoint instead.
 *
 * Gated four ways, each sufficient on its own to refuse:
 *  1. The route is only registered when `isTestAdminSeamEnabled()` (development
 *     + memory store); see `express/router.ts`.
 *  2. The handler re-checks that gate, in case it's ever registered elsewhere.
 *  3. `checkTestBypass`: the `x-test-bypass-secret` header must match a
 *     configured secret (never honored in production).
 *  4. Only `@example.com` accounts can be promoted (see the body schema).
 *
 * Gate failures throw `NotFoundError`, so the route is indistinguishable from
 * one that doesn't exist.
 */
export const makeTestAdmin: RouteHandler = async (req, deps) => {
  if (!isTestAdminSeamEnabled() || !checkTestBypass(req)) {
    throw new NotFoundError();
  }

  const { body } = validate(req, { body: testMakeAdminBodySchema });

  const user = await deps.repositories.users.findByEmail(body.email);
  if (!user) {
    throw new NotFoundError();
  }
  const updated = await deps.repositories.users.setAdmin(user.id, true);

  return { status: 200, body: { data: { id: updated.id, email: updated.email, isAdmin: updated.isAdmin } } };
};
