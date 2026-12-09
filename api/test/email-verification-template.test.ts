import { describe, it, expect, afterEach } from 'vitest';
import render from '../services/email/email-templates/email-verification';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';

describe('email-verification template', () => {
  afterEach(restoreEnvConfig);

  it('renders a verify-email link with the code and encoded email', () => {
    withEnvConfig({ SITE_URL: 'https://example.test' });

    const { html } = render({
      locale: 'en',
      email: 'user+test@example.com',
      emailVerificationCode: 'XYZ789',
    });

    expect(html).toContain(
      'https://example.test/verify-email?code=XYZ789&amp;email=user%2Btest%40example.com',
    );
  });

  // Mail clients detect and offer one-time codes from the subject, preview text
  // and text part, so the code must appear in each, not only in the HTML body.
  it('puts the code where clients can detect and copy it', () => {
    withEnvConfig({ SITE_URL: 'https://example.test' });

    const { subject, html, text, headers } = render({
      locale: 'en',
      email: 'user+test@example.com',
      emailVerificationCode: '042317',
    });

    expect(subject).toBe('042317 is your My Bible Log verification code');
    expect(html).toContain('Your verification code is: 042317</div>');
    expect(html).toMatch(/user-select:all;[^>]*>042317<\/div>/);
    expect(text).toContain('Your verification code is: 042317');
    expect(text).toContain('https://example.test/verify-email?code=042317&email=user%2Btest%40example.com');
    expect(text).not.toMatch(/<[a-z]/);
    expect(headers).toEqual({ 'OTP-Token': '"042317"; origin="https://example.test"' });
  });

  it('localizes the subject with the code first', () => {
    withEnvConfig({ SITE_URL: 'https://example.test' });

    const { subject } = render({ locale: 'fr', email: 'a@example.com', emailVerificationCode: '123456' });

    expect(subject).toBe('123456 est votre code de vérification My Bible Log');
  });
});
