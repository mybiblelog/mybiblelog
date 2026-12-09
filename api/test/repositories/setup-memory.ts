import { afterAll } from 'vitest';

/**
 * Setup for running the repository suite against the in-memory backend
 * (`npm run test:repositories:memory`). Needs no MongoDB. Must run before any
 * test module imports `config`, which reads `DATA_STORE` once.
 */
process.env.DATA_STORE = 'memory';

// The remaining variables `config` requires but these tests never use.
process.env.SITE_URL ??= 'http://localhost:3000';
process.env.JWT_SECRET ??= 'memory-repository-tests';
process.env.EMAIL_SENDING_DOMAIN ??= 'example.com';
process.env.EMAIL_UNSUBSCRIBE_ADDRESS ??= 'unsubscribe@example.com';
process.env.RESEND_API_KEY ??= 'unused';
process.env.GOOGLE_CLIENT_ID ??= 'unused';
process.env.GOOGLE_CLIENT_SECRET ??= 'unused';
process.env.GOOGLE_REDIRECT ??= 'http://localhost:3000/unused';

afterAll(async () => {
  const { resetMemoryStore } = await import('../../repositories/memory/store');
  resetMemoryStore();
});
