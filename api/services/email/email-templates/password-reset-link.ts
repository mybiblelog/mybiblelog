import { LocaleCode } from '@mybiblelog/shared';
import locales from '../locales/content';
import { substitute } from '../locales/substitute';
import { getLocaleBaseUrl, renderCodeEmail } from './helpers';

type RenderPasswordResetLinkParams = {
  locale: LocaleCode;
  email: string;
  passwordResetCode: string;
  /** Leave out the magic link, for requests made in the mobile app. */
  codeOnly?: boolean;
};

const render = ({
  locale,
  email,
  passwordResetCode,
  codeOnly = false,
}: RenderPasswordResetLinkParams) => {
  const t = locales[locale].password_reset;
  const link = getLocaleBaseUrl(locale)
    + '/reset-password?code=' + passwordResetCode
    + '&email=' + encodeURIComponent(email);

  return renderCodeEmail({
    subject: substitute(t.subject, { code: passwordResetCode }),
    code: passwordResetCode,
    codeIntro: t.code_intro,
    after: [codeOnly ? t.enter_in_app : substitute(t.click_to_reset, { link })],
  });
};

export default render;
