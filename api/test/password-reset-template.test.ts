import { describe, it, expect, afterEach } from 'vitest';
import render from '../services/email/email-templates/password-reset-link';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';

describe('password-reset template', () => {
  afterEach(restoreEnvConfig);

  it('puts the code in the subject, body, text part and OTP-Token header', () => {
    withEnvConfig({ SITE_URL: 'https://example.test' });

    const { subject, html, text, headers } = render({
      locale: 'en',
      email: 'user@example.com',
      passwordResetCode: '555123',
    });

    expect(subject).toBe('555123 is your My Bible Log password reset code');
    expect(html).toContain('https://example.test/reset-password?code=555123&amp;email=user%40example.com');
    expect(html).toMatch(/user-select:all;[^>]*>555123<\/div>/);
    expect(text).toContain('Your password reset code is: 555123');
    expect(text).toContain('this magic link (https://example.test/reset-password?code=555123&email=user%40example.com)');
    expect(headers).toEqual({ 'OTP-Token': '"555123"; origin="https://example.test"' });
  });
});
