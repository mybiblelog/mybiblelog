import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getLocaleCodes } from '@mybiblelog/shared';
import renderEmailUpdate from '../services/email/email-templates/email-update';
import renderEmailVerification from '../services/email/email-templates/email-verification';
import renderPasswordReset from '../services/email/email-templates/password-reset-link';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';

/**
 * Requests made in the mobile app get the code without a magic link, which
 * would sign the user in on the website and leave the app signed out.
 */
const templates = {
  'email-verification': (locale: ReturnType<typeof getLocaleCodes>[number], codeOnly: boolean) =>
    renderEmailVerification({ locale, email: 'a@example.com', emailVerificationCode: '042317', codeOnly }),
  'password-reset': (locale: ReturnType<typeof getLocaleCodes>[number], codeOnly: boolean) =>
    renderPasswordReset({ locale, email: 'a@example.com', passwordResetCode: '042317', codeOnly }),
  'email-update': (locale: ReturnType<typeof getLocaleCodes>[number], codeOnly: boolean) =>
    renderEmailUpdate({
      locale, currentEmail: 'a@example.com', newEmail: 'b@example.com', newEmailVerificationCode: '042317', codeOnly,
    }),
};

describe.each(Object.entries(templates))('%s template', (_name, render) => {
  beforeEach(() => withEnvConfig({ SITE_URL: 'https://example.test' }));
  afterEach(restoreEnvConfig);

  it.each(getLocaleCodes())('leaves the magic link out of code-only emails (%s)', (locale) => {
    const { subject, html, text } = render(locale, true);
    for (const body of [html, text]) {
      expect(body).toContain('042317');
      expect(body).toContain('My Bible Log');
      expect(body).not.toContain('code=042317');
      expect(body).not.toContain('{{');
    }
    expect(subject).toContain('042317');
  });

  it('includes the magic link otherwise', () => {
    const { html, text } = render('en', false);
    expect(html).toContain('code=042317');
    expect(text).toContain('code=042317');
  });
});
