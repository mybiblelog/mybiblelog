import type { TranslationKey } from "@/src/i18n";

/**
 * Maps an API error `code` to its i18n message key. Mirrors the Nuxt `$terr`
 * helper, which translates `api_error.${code}`. Codes without an entry have no
 * user-facing message and fall back to a generic error at the call site; those
 * must be listed in `GENERIC_API_ERROR_CODES` (a parity test checks every code
 * in shared's `ALL_API_ERROR_CODES` is one or the other).
 *
 * `unknown_error` and `network_error` are client-side codes, not sent by the API.
 */
export const API_ERROR_MESSAGE_KEYS = {
  unknown_error: "api_error_unknown_error",
  network_error: "api_error_network_error",
  validation_error: "api_error_validation_error",
  required: "api_error_required",
  not_valid: "api_error_not_valid",
  unique: "api_error_unique",
  min_length: "api_error_min_length",
  max_length: "api_error_max_length",
  review: "api_error_review",
  not_found: "api_error_not_found",
  invalid_login: "api_error_invalid_login",
  verify_email: "api_error_verify_email",
  new_email_required: "api_error_new_email_required",
  new_email_invalid: "api_error_new_email_invalid",
  new_email_unchanged: "api_error_new_email_unchanged",
  email_in_use: "api_error_email_in_use",
  password_incorrect: "api_error_password_incorrect",
  account_not_found: "api_error_account_not_found",
  password_reset_link_expired: "api_error_password_reset_link_expired",
  too_many_requests: "api_error_too_many_requests",
  invalid_request: "api_error_invalid_request",
  email_not_verified: "api_error_email_not_verified",
  verification_code_expired: "api_error_verification_code_expired",
  passage_conflict: "api_error_passage_conflict",
  tag_in_use: "api_error_tag_in_use",
  unauthenticated: "api_error_unauthenticated",
  unauthorized: "api_error_unauthorized",
  internal_server_error: "api_error_internal_server_error",
} satisfies Record<string, TranslationKey>;

/**
 * API codes deliberately left without a specific mobile message; they render
 * the generic fallback.
 */
export const GENERIC_API_ERROR_CODES: readonly string[] = [
  // Only the web admin panel can trigger this; mobile has no admin screens.
  "admin_cannot_delete_own_account",
];
