import { describe, expect, it } from 'vitest';
import { ALL_API_ERROR_CODES, getLocaleCodes } from '@mybiblelog/shared';
import { loadLocaleMessages } from '../../../shared/i18n/index';

describe('API error message parity', () => {
  it.each(getLocaleCodes())('every API error code has an errors.api_error message in %s', async (locale) => {
    const messages = (await loadLocaleMessages(locale)).errors.api_error as Record<string, string>;
    const missing = ALL_API_ERROR_CODES.filter(code => !messages[code]);
    expect(missing).toEqual([]);
  });
});
