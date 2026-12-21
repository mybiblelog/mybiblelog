import {
  translateApiError as translateSharedApiError,
  type ApiErrorDetail,
} from "@mybiblelog/shared";
import type { TranslationKey } from "@/src/i18n";
import { createMobileTranslator } from "./sharedTranslator";

export { API_ERROR_MESSAGE_KEYS, GENERIC_API_ERROR_CODES } from "./apiErrorKeys";

type TFn = (key: TranslationKey, options?: Record<string, unknown>) => string;

/**
 * Translates a single API error detail. Returns `null` when the code has no
 * known message so the caller can decide on a fallback. The detail's
 * `properties` are passed through for interpolation (e.g. `%{email}`,
 * `%{minlength}`), matching the web app. `field` is not: it is the raw API
 * field name, which is not fit to show a user.
 */
export function translateApiError(t: TFn, detail: ApiErrorDetail): string | null {
  // The locale only matters for dates/numbers, which API errors don't format.
  return translateSharedApiError(detail, createMobileTranslator(t, ""));
}

/**
 * Translates a bare API error `code` (e.g. from `toApiErrorCode`) to a
 * user-facing message, falling back to the generic `unknown_error` message for
 * codes without a specific one. Use for surfacing store error states in the UI
 * so a raw error string is never shown.
 */
export function translateApiErrorCode(t: TFn, code: string): string {
  return translateApiError(t, { field: null, code }) ?? t("api_error_unknown_error");
}
