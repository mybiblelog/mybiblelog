import { describe, it, expect } from 'vitest';
import { isISODate } from '../validation/iso-date';

describe('isISODate', () => {
  it.each(['2026-01-31', '2024-02-29', '0001-01-01'])('accepts %s', (value) => {
    expect(isISODate(value)).toBe(true);
  });

  it.each([
    '2026-13-01', '2026-00-10', '2026-01-00', '2024-02-30', '2025-02-29', '2026-04-31',
    '2024-1-5', '2024/01/05', '2024-01-05T00:00:00Z', '2024-01-05\n', '', 'not-a-date',
  ])('rejects %j', (value) => {
    expect(isISODate(value)).toBe(false);
  });
});
