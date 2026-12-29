import { LocaleCode } from '@mybiblelog/shared';
import locales from '../locales/content';
import { substitute } from '../locales/substitute';
import { getLocaleBaseUrl, renderCodeEmail } from './helpers';

type RenderEmailUpdateParams = {
  locale: LocaleCode;
  currentEmail: string;
  newEmail: string;
  newEmailVerificationCode: string;
  /** Leave out the magic link, for requests made in the mobile app. */
  codeOnly?: boolean;
};

const render = ({
  locale,
  currentEmail,
  newEmail,
  newEmailVerificationCode,
  codeOnly = false,
}: RenderEmailUpdateParams) => {
  const t = locales[locale].email_update;
  // Completion looks the account up by its CURRENT email (which holds the
  // pending code), so the link embeds currentEmail — not the new address.
  const link = getLocaleBaseUrl(locale)
    + '/change-email?code=' + newEmailVerificationCode
    + '&email=' + encodeURIComponent(currentEmail);

  return renderCodeEmail({
    subject: substitute(t.subject, { code: newEmailVerificationCode }),
    code: newEmailVerificationCode,
    codeIntro: t.code_intro,
    before: [substitute(t.email_update_requested, { currentEmail, newEmail })],
    after: [
      codeOnly ? substitute(t.enter_in_app, { newEmail }) : substitute(t.click_to_confirm, { link, newEmail }),
      t.if_you_did_not_request,
    ],
  });
};

export default render;
