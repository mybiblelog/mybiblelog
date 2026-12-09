import { LocaleCode } from '@mybiblelog/shared';
import { getConfig } from '../../../config';
import renderBrandedEmail from './branded-wrapper';

export const getLocaleBaseUrl = (locale: LocaleCode) => {
  const localePathSegment = locale === 'en' ? '' : '/' + locale;
  return getConfig().siteUrl + localePathSegment;
};

// Styling for code emails lives inline: many clients (notably Gmail) strip or
// ignore <head><style>, so classes defined in the branded wrapper's head aren't
// reliable here.

// Slightly larger body copy so the surrounding instructions read comfortably
// next to the enlarged code block.
export const emailParagraphStyle = 'font-size:18px;line-height:1.5;margin:0 0 16px;';

// Renders the one-time code as the visual focal point of the email: its own line,
// centered, large, and boxed so it's easy to read and copy. The code stays one
// unbroken text node (letter-spacing is visual only), and `user-select:all` lets
// a single tap or click select the whole code.
export const renderCodeBlock = (code: string) => (
  `<div style="font-size:34px;font-weight:700;letter-spacing:6px;text-align:center;`
  + `font-family:'Courier New',monospace;color:#1f3d7a;background:#f1f4fb;`
  + `border:1px solid #d3dcf0;border-radius:8px;padding:18px 12px;margin:20px 0;`
  + `white-space:nowrap;user-select:all;-webkit-user-select:all;">`
  + `${code}</div>`
);

// Hidden preview text: clients show the start of the body next to the subject in
// inbox lists and notifications, so leading with the code surfaces it there.
export const renderPreheader = (text: string) => (
  `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;`
  + `mso-hide:all;font-size:1px;line-height:1px;color:transparent;">${text}</div>`
);

// Plain-text alternative of a code email body: the HTML paragraphs with links
// written out as "label (url)". OTP detectors often read only the text part.
const decodeEntities = (value: string) => value
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&');

export const htmlToPlainText = (html: string) => decodeEntities(
  html
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g, '$2 ($1)')
    .replace(/<[^>]+>/g, ''),
);

// TECH-DEBT(otp-token-email-header): draft header carrying the code and the
// origin it is valid for, so mail clients and browsers could offer it without
// heuristics (an email counterpart to SMS origin-bound codes / WebOTP).
export const buildOtpTokenHeader = (code: string): Record<string, string> => {
  const origin = new URL(getConfig().siteUrl).origin;
  return { 'OTP-Token': `"${code}"; origin="${origin}"` };
};

type CodeEmailParams = {
  subject: string;
  code: string;
  codeIntro: string;
  /** Paragraphs (HTML) shown before the code. */
  before?: string[];
  /** Paragraphs (HTML) shown after the code. */
  after: string[];
};

// Shared shape of the verification-code emails: the code in the subject, the
// preview text, the body and the text part, plus the OTP-Token header.
export const renderCodeEmail = ({ subject, code, codeIntro, before = [], after }: CodeEmailParams) => {
  const p = (html: string) => `<p style="${emailParagraphStyle}">${html}</p>`;
  const contentHtml = [
    renderPreheader(`${codeIntro} ${code}`),
    ...before.map(p),
    p(codeIntro),
    renderCodeBlock(code),
    ...after.map(p),
  ].join('');
  const text = [
    ...before,
    `${codeIntro} ${code}`,
    ...after,
  ].map(htmlToPlainText).join('\n\n') + '\n';

  return {
    subject,
    html: renderBrandedEmail({ title: subject, contentHtml }),
    text,
    headers: buildOtpTokenHeader(code),
  };
};
