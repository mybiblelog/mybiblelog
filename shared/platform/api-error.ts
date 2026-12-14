/**
 * The API's error envelope and the client-side helpers built on it, shared by
 * the web and mobile HTTP adapters.
 *
 * The API serializes errors as `{ error: { code, errors? } }`. `errors` is a
 * list of field-level details; a detail with `field: null` is a top-level
 * (form) error.
 */

export type ApiErrorDetail = {
  /** Field name for field-level errors; `null` for top-level/form errors. */
  field: string | null;
  /** Machine-readable, i18n-friendly code, e.g. `invalid_login`. */
  code: string;
  /** Optional metadata interpolated into the message, e.g. `{ maxlength }`. */
  properties?: Record<string, unknown>;
};

export type ApiErrorPayload = {
  /** Top-level error code. */
  code: string;
  /** Optional field-level errors. */
  errors?: ApiErrorDetail[];
};

/** An `ApiErrorPayload` whose `errors` list is always present. */
export type ParsedApiErrorPayload = Required<ApiErrorPayload>;

/** Typed error thrown by the HTTP adapters for API error responses. */
export class ApiError extends Error {
  readonly code: string;
  readonly errors: ApiErrorDetail[];
  /** HTTP status of the failed response, when known. */
  readonly status?: number;

  constructor(payload: ApiErrorPayload, status?: number) {
    super(payload.code);
    this.name = 'ApiError';
    this.code = payload.code;
    this.errors = payload.errors ?? [];
    this.status = status;
  }
}

export class UnknownApiError extends ApiError {
  constructor() {
    super({ code: 'unknown_error', errors: [] });
  }
}

/**
 * Machine-readable code for any thrown value, for surfacing a translated
 * message instead of a raw (possibly platform-native) error string.
 */
export function toApiErrorCode(err: unknown): string {
  return err instanceof ApiError ? err.code : 'unknown_error';
}

/**
 * Extracts an `ApiErrorPayload` from a parsed response body, dropping malformed
 * details. Falls back to `unknown_error` when the body isn't an error envelope.
 */
export function parseApiErrorBody(body: unknown): ParsedApiErrorPayload {
  const error = body && typeof body === 'object' ? (body as Record<string, unknown>).error : undefined;
  if (!error || typeof error !== 'object') {
    return { code: 'unknown_error', errors: [] };
  }

  const e = error as Record<string, unknown>;
  const code = typeof e.code === 'string' && e.code ? e.code : 'unknown_error';
  const rawErrors = Array.isArray(e.errors) ? e.errors : [];
  const errors: ApiErrorDetail[] = rawErrors.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') { return []; }
    const detail = entry as Record<string, unknown>;
    if (typeof detail.code !== 'string') { return []; }
    return [{
      field: typeof detail.field === 'string' ? detail.field : null,
      code: detail.code,
      properties: detail.properties && typeof detail.properties === 'object'
        ? detail.properties as Record<string, unknown>
        : undefined,
    }];
  });

  return { code, errors };
}

/**
 * Converts an error payload into a map keyed by field name, with top-level
 * errors under `_form`. With no details, the payload code becomes the `_form`
 * error. The last detail for a repeated field wins.
 */
export function mapFormErrors(payload: ApiErrorPayload): Record<string, ApiErrorDetail> {
  const formErrors: Record<string, ApiErrorDetail> = {};
  const errors = payload.errors ?? [];

  if (!errors.length) {
    formErrors._form = { field: null, code: payload.code };
    return formErrors;
  }

  for (const err of errors) {
    if (err.field) {
      formErrors[err.field] = err;
    }
    else {
      formErrors._form = err;
    }
  }
  return formErrors;
}
