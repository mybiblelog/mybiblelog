import { LocaleCode } from '@mybiblelog/shared';
import locales from '../locales/content';
import { substitute } from '../locales/substitute';
import { getLocaleBaseUrl, renderCodeEmail } from './helpers';

type RenderEmailVerificationParams = {
  locale: LocaleCode;
  email: string;
  emailVerificationCode: string;
};

const render = ({ locale, email, emailVerificationCode }: RenderEmailVerificationParams) => {
  const t = locales[locale].email_verification;
  // The link carries both the code and the account email so the same
  // email-scoped endpoint validates it, exactly as the typed code does.
  const link = getLocaleBaseUrl(locale)
    + '/verify-email?code=' + emailVerificationCode
    + '&email=' + encodeURIComponent(email);

  return renderCodeEmail({
    subject: substitute(t.subject, { code: emailVerificationCode }),
    code: emailVerificationCode,
    codeIntro: t.code_intro,
    after: [substitute(t.click_to_verify, { link })],
  });
};

export default render;
