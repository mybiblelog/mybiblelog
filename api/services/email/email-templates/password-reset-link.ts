import { LocaleCode } from '@mybiblelog/shared';
import locales from '../locales/content';
import { substitute } from '../locales/substitute';
import { getLocaleBaseUrl, renderCodeEmail } from './helpers';

type RenderPasswordResetLinkParams = {
  locale: LocaleCode;
  email: string;
  passwordResetCode: string;
};

const render = ({
  locale,
  email,
  passwordResetCode,
}: RenderPasswordResetLinkParams) => {
  const t = locales[locale].password_reset;
  const link = getLocaleBaseUrl(locale)
    + '/reset-password?code=' + passwordResetCode
    + '&email=' + encodeURIComponent(email);

  return renderCodeEmail({
    subject: substitute(t.subject, { code: passwordResetCode }),
    code: passwordResetCode,
    codeIntro: t.code_intro,
    after: [substitute(t.click_to_reset, { link })],
  });
};

export default render;
