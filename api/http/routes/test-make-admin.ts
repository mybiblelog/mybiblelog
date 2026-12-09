import { type RouteDefinition } from '../types';
import { testMakeAdminBodySchema, testMakeAdminResultSchema } from '../../validation/schemas/test-make-admin';
import { makeTestAdmin } from '../handlers/test-make-admin';

/**
 * Route table for the test-only "make admin" seam. Registered only when
 * `isTestAdminSeamEnabled()`; see the handler for the full set of gates.
 */
export const testMakeAdminRoutes: RouteDefinition[] = [
  {
    method: 'POST',
    path: '/test/make-admin',
    handler: makeTestAdmin,
    docs: {
      summary: 'Grant admin to an @example.com test account (development + in-memory store only)',
      description:
        'Exists only when NODE_ENV=development and DATA_STORE=memory. Requires the '
        + 'x-test-bypass-secret header; responds 404 otherwise.',
      tags: ['Test'],
      public: true,
      request: { body: testMakeAdminBodySchema },
      response: { description: 'The promoted user', schema: testMakeAdminResultSchema },
      errors: [400, 404],
    },
  },
];
