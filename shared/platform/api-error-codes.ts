/**
 * Every error code the API can send, as top-level `code` or as a detail
 * `errors[].code`. Clients translate each one (web: `api_error.<code>`,
 * mobile: `API_ERROR_MESSAGE_KEYS`); parity tests in web and mobile iterate
 * `ALL_API_ERROR_CODES` so a code added here without a message fails CI.
 */
export const ApiErrorCode = {
  ValidationError: 'validation_error', // 400
  InvalidRequest: 'invalid_request', // 400
  Unauthenticated: 'unauthenticated', // 401
  Unauthorized: 'unauthorized', // 403
  NotFound: 'not_found', // 404
  TooManyRequests: 'too_many_requests', // 429
  InternalServerError: 'internal_server_error', // 500
} as const;

export type ApiErrorCode = typeof ApiErrorCode[keyof typeof ApiErrorCode];

export const ApiErrorDetailCode = {
  // Request Input Validation Errors
  // (produced by zod request validation; see api/validation/zod-error.ts)
  Required: 'required',
  NotValid: 'not_valid',
  Unique: 'unique',
  MinLength: 'min_length', // properties.minlength
  MaxLength: 'max_length', // properties.maxlength
  Review: 'review',
  PassageConflict: 'passage_conflict', // `passage` and the verse id pair name different ranges

  // Custom Errors
  InvalidLogin: 'invalid_login',
  VerifyEmail: 'verify_email', // properties.email
  NewEmailRequired: 'new_email_required',
  NewEmailInvalid: 'new_email_invalid',
  NewEmailUnchanged: 'new_email_unchanged',
  EmailInUse: 'email_in_use',
  PasswordIncorrect: 'password_incorrect',
  AccountNotFound: 'account_not_found',
  PasswordResetLinkExpired: 'password_reset_link_expired',
  EmailNotVerified: 'email_not_verified',
  VerificationCodeExpired: 'verification_code_expired',
  AdminCannotDeleteOwnAccount: 'admin_cannot_delete_own_account',
  TagInUse: 'tag_in_use',
} as const;

export type ApiErrorDetailCode = typeof ApiErrorDetailCode[keyof typeof ApiErrorDetailCode];

export const ALL_API_ERROR_CODES: readonly (ApiErrorCode | ApiErrorDetailCode)[] = [
  ...Object.values(ApiErrorCode),
  ...Object.values(ApiErrorDetailCode),
];
