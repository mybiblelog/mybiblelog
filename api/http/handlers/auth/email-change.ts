import { ApiErrorDetailCode } from '../../errors/error-codes';
import { ValidationError } from '../../errors/validation-errors';
import { generateUserJWT, isCodeValid, isEmailVerified } from '../../../repositories/helpers/user-auth';
import { emailString } from '../../../validation/primitives';
import { LocaleCode } from '@mybiblelog/shared';
import { authCookie } from '../../helpers/auth-cookie';
import { isWebClient, wantsCodeOnlyEmail } from '../../helpers/platform';
import { type RouteHandler } from '../../types';
import { asRecord } from './shared';

// POST /auth/change-email - Begin an email change and enqueue a confirmation email
export const beginEmailChange: RouteHandler = async (req, deps) => {
  await deps.rateLimiter.check(req, { maxRequests: 5, windowMs: 60 * 60 * 1000 });

  const { users } = deps.repositories;
  const currentUser = await deps.authenticate(req, { allowUnverified: true });
  const { newEmail: rawNewEmail, password } = asRecord(req.body);

  // Require string values to prevent NoSQL operator injection. Each failure
  // gets its own code so the client can say what is actually wrong -- a
  // malformed address and an unchanged address are different mistakes.
  if (typeof rawNewEmail !== 'string' || !rawNewEmail.trim()) {
    throw new ValidationError([{ code: ApiErrorDetailCode.NewEmailRequired, field: 'newEmail' }]);
  }
  // Match the normalization `beginEmailUpdate` applies before storing, so the
  // unchanged-address check below can't be sidestepped by case or whitespace.
  const newEmail = rawNewEmail.trim().toLowerCase();
  if (!emailString.safeParse(newEmail).success) {
    throw new ValidationError([{ code: ApiErrorDetailCode.NewEmailInvalid, field: 'newEmail' }]);
  }
  if (typeof password !== 'string' || !password) {
    throw new ValidationError([{ code: ApiErrorDetailCode.PasswordIncorrect, field: 'password' }]);
  }

  // disallow newEmail to be current email
  if (newEmail === currentUser.email.trim().toLowerCase()) {
    throw new ValidationError([{ code: ApiErrorDetailCode.NewEmailUnchanged, field: 'newEmail' }]);
  }

  // NOTE: We intentionally do NOT check here whether newEmail is already in use
  // by another user, because doing so would let any logged-in user probe which
  // email addresses have accounts (account enumeration). The check is enforced
  // when the change is completed, which requires the code sent to the new email.

  const passwordValid = await users.verifyPassword(currentUser.id, password);
  if (!passwordValid) {
    throw new ValidationError([{ code: ApiErrorDetailCode.PasswordIncorrect, field: 'password' }]);
  }

  // have the new email confirmation expire in 1 hour
  const updatedUser = await users.beginEmailUpdate(currentUser.id, newEmail);

  deps.emailService.queueEmailUpdateLink(
    currentUser.email,
    newEmail,
    updatedUser.newEmailVerificationCode,
    currentUser.settings.locale as LocaleCode,
    { codeOnly: wantsCodeOnlyEmail(req) },
  );

  return { status: 200, body: { data: { success: true } } };
};

// GET /auth/change-email - Report any in-progress email change for the current user
export const getEmailChange: RouteHandler = async (req, deps) => {
  const currentUser = await deps.authenticate(req, { allowUnverified: true });

  if (currentUser.newEmail) {
    return {
      status: 200,
      body: { data: { newEmail: currentUser.newEmail, expires: currentUser.newEmailVerificationExpires } },
    };
  }

  return { status: 200, body: { data: { newEmail: null, expires: null } } };
};

// DELETE /auth/change-email - Cancel any in-progress email change
export const cancelEmailChange: RouteHandler = async (req, deps) => {
  try {
    const currentUser = await deps.authenticate(req, { allowUnverified: true });

    if (currentUser.newEmail) {
      await deps.repositories.users.cancelEmailUpdate(currentUser.id);
      return { status: 200, body: { data: true } };
    }

    return { status: 200, body: { data: false } };
  }
  catch (err) {
    console.log(err);
    return { status: 200, body: { data: false } };
  }
};

// POST /auth/change-email - Complete an email change via {email, code}, set the auth cookie.
// `email` is the account's CURRENT address (the record holding newEmailVerificationCode
// is keyed by it); the modal knows it from the session and the magic link embeds it.
// Unauthenticated so the link works whether or not the user is signed in.
export const completeEmailChange: RouteHandler = async (req, deps) => {
  await deps.rateLimiter.check(req, { maxRequests: 5, windowMs: 60 * 60 * 1000 });

  const { email: rawEmail, code } = asRecord(req.body);
  if (typeof rawEmail !== 'string' || typeof code !== 'string') {
    throw new ValidationError([{ code: ApiErrorDetailCode.VerificationCodeExpired, field: null }]);
  }
  const email = rawEmail.trim().toLowerCase();

  await deps.rateLimiter.check(req, { maxRequests: 5, windowMs: 60 * 60 * 1000, keyFn: () => `email:${email}` });

  const { users } = deps.repositories;
  const user = await users.findByEmail(email);

  if (!user || !isCodeValid({
    code,
    expectedCode: user.newEmailVerificationCode,
    expiresAt: user.newEmailVerificationExpires,
    attempts: user.newEmailVerificationAttempts,
  })) {
    if (user) {
      await users.recordNewEmailVerificationAttempt(user.id);
    }
    throw new ValidationError([{ code: ApiErrorDetailCode.VerificationCodeExpired, field: null }]);
  }

  const { newEmail } = user;

  // Ensure the new email isn't in use by another user. Unlikely, but possible:
  // we validate here so the owner of an address cannot lose it because another
  // user requested to change to that address first.
  const existingUserWithEmail = await users.findByEmail(newEmail as string);
  if (existingUserWithEmail) {
    throw new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: null }]);
  }

  let updatedUser = await users.completeEmailUpdate(user.id);
  // The code reached the new address, which verifies it. This is also how an
  // unverified account fixes a mistyped signup address.
  if (!isEmailVerified(updatedUser)) {
    updatedUser = await users.markEmailVerified(user.id);
  }
  const token = generateUserJWT(updatedUser);
  return {
    status: 200,
    body: { data: { token: isWebClient(req) ? undefined : token } },
    cookies: [authCookie(token)],
  };
};
