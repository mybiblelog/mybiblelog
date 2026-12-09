import { z } from 'zod';
import { TEST_ADMIN_EMAIL_DOMAIN } from '../../http/helpers/test-admin-seam';

/** Body of the test-only "make admin" seam (`POST /test/make-admin`). */
export const testMakeAdminBodySchema = z.object({
  email: z.string().trim().toLowerCase().email()
    .refine((email) => email.endsWith(`@${TEST_ADMIN_EMAIL_DOMAIN}`), {
      message: `Only @${TEST_ADMIN_EMAIL_DOMAIN} test accounts can be promoted`,
    }),
});

export const testMakeAdminResultSchema = z.object({
  id: z.string(),
  email: z.string(),
  isAdmin: z.boolean(),
});
