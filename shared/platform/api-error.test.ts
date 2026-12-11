import { describe, it, expect } from 'vitest';
import {
  ApiError,
  UnknownApiError,
  mapFormErrors,
  parseApiErrorBody,
  toApiErrorCode,
  type ApiErrorDetail,
} from './api-error.js';

describe('ApiError', () => {
  it('is an Error with name "ApiError" and the payload code as message', () => {
    const err = new ApiError({ code: 'bad_request' });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('ApiError');
    expect(err.message).toBe('bad_request');
    expect(err.code).toBe('bad_request');
    expect(err.status).toBeUndefined();
  });

  it('defaults errors to an empty array when omitted', () => {
    expect(new ApiError({ code: 'x' }).errors).toEqual([]);
  });

  it('retains provided field errors and status', () => {
    const errors = [{ field: 'email', code: 'invalid' }];
    const err = new ApiError({ code: 'validation', errors }, 422);
    expect(err.errors).toEqual(errors);
    expect(err.status).toBe(422);
  });
});

describe('UnknownApiError', () => {
  it('is an ApiError with the unknown_error code and no field errors', () => {
    const err = new UnknownApiError();
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('unknown_error');
    expect(err.errors).toEqual([]);
  });
});

describe('toApiErrorCode', () => {
  it('returns the ApiError code, or unknown_error for anything else', () => {
    expect(toApiErrorCode(new ApiError({ code: 'invalid_login' }))).toBe('invalid_login');
    expect(toApiErrorCode(new Error('boom'))).toBe('unknown_error');
    expect(toApiErrorCode('nope')).toBe('unknown_error');
  });
});

describe('parseApiErrorBody', () => {
  it('extracts code and field-level details', () => {
    const payload = parseApiErrorBody({
      error: {
        code: 'validation_error',
        errors: [
          { field: 'email', code: 'required' },
          { field: 'password', code: 'min_length', properties: { minlength: 8 } },
        ],
      },
    });
    expect(payload.code).toBe('validation_error');
    expect(payload.errors).toHaveLength(2);
    expect(payload.errors[1]).toEqual({ field: 'password', code: 'min_length', properties: { minlength: 8 } });
  });

  it('treats a null field as a top-level error', () => {
    const payload = parseApiErrorBody({
      error: { code: 'invalid_login', errors: [{ field: null, code: 'invalid_login' }] },
    });
    expect(payload.errors[0]!.field).toBeNull();
  });

  it('drops malformed detail entries (no string code)', () => {
    const payload = parseApiErrorBody({
      error: { code: 'x', errors: [{ field: 'a' }, null, 5, { code: 'ok' }] },
    });
    expect(payload.errors).toEqual([{ field: null, code: 'ok', properties: undefined }]);
  });

  it('falls back to unknown_error for an unrecognized body', () => {
    expect(parseApiErrorBody(undefined)).toEqual({ code: 'unknown_error', errors: [] });
    expect(parseApiErrorBody({ nope: true })).toEqual({ code: 'unknown_error', errors: [] });
    expect(parseApiErrorBody({ error: {} })).toEqual({ code: 'unknown_error', errors: [] });
  });
});

describe('mapFormErrors', () => {
  it('falls back to a _form error when there are no field errors', () => {
    expect(mapFormErrors({ code: 'bad_request', errors: [] })).toEqual({
      _form: { field: null, code: 'bad_request' },
    });
  });

  it('falls back to a _form error when errors is undefined', () => {
    expect(mapFormErrors({ code: 'oops' })).toEqual({ _form: { field: null, code: 'oops' } });
  });

  it('buckets field errors by field name', () => {
    const email: ApiErrorDetail = { field: 'email', code: 'invalid' };
    const password: ApiErrorDetail = { field: 'password', code: 'too_short' };
    expect(mapFormErrors({ code: 'validation', errors: [email, password] })).toEqual({ email, password });
  });

  it('routes errors without a field to _form', () => {
    const formLevel: ApiErrorDetail = { field: null, code: 'conflict' };
    expect(mapFormErrors({ code: 'validation', errors: [formLevel] })).toEqual({ _form: formLevel });
  });

  it('mixes field and form-level errors', () => {
    const email: ApiErrorDetail = { field: 'email', code: 'invalid' };
    const formLevel: ApiErrorDetail = { field: null, code: 'conflict' };
    const result = mapFormErrors({ code: 'validation', errors: [email, formLevel] });
    expect(result.email).toBe(email);
    expect(result._form).toBe(formLevel);
  });

  it('last error wins for a repeated field', () => {
    const first: ApiErrorDetail = { field: 'email', code: 'invalid' };
    const second: ApiErrorDetail = { field: 'email', code: 'taken' };
    expect(mapFormErrors({ code: 'validation', errors: [first, second] })).toEqual({ email: second });
  });
});
