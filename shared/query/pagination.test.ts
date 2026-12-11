import { describe, it, expect } from 'vitest';
import { clampPage, paginationFromMeta, totalPagesFor } from './pagination.js';

describe('paginationFromMeta', () => {
  it('derives page and totalPages from offset, limit and size', () => {
    expect(paginationFromMeta({ offset: 20, limit: 10, size: 25 })).toEqual({ limit: 10, page: 3, size: 25, totalPages: 3 });
  });

  it('treats an empty result as page 1 of 1', () => {
    expect(paginationFromMeta({ offset: 0, limit: 10, size: 0 })).toEqual({ limit: 10, page: 1, size: 0, totalPages: 1 });
  });

  it('coerces missing or malformed values', () => {
    expect(paginationFromMeta({ offset: undefined, limit: 10, size: 'x' })).toEqual({ limit: 10, page: 1, size: 0, totalPages: 1 });
    expect(paginationFromMeta({ offset: -5, limit: 0, size: 3 })).toMatchObject({ limit: 1, page: 1, totalPages: 3 });
  });
});

describe('totalPagesFor / clampPage', () => {
  it('rounds up and never goes below 1', () => {
    expect(totalPagesFor(25, 10)).toBe(3);
    expect(totalPagesFor(0, 10)).toBe(1);
  });

  it('clamps into 1..totalPages', () => {
    expect(clampPage(99, 3)).toBe(3);
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(Number.NaN, 3)).toBe(1);
    expect(clampPage(2, 3)).toBe(2);
  });
});
