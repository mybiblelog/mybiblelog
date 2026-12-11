import { describe, it, expect } from 'vitest';
import { parseCookieHeader } from './cookies.js';

describe('parseCookieHeader', () => {
  it('parses and decodes name/value pairs', () => {
    expect(parseCookieHeader('a=1; b=hello%20world')).toEqual({ a: '1', b: 'hello world' });
  });

  it('skips empty and nameless parts', () => {
    expect(parseCookieHeader(' ; =x; c=3')).toEqual({ c: '3' });
  });

  it('keeps the raw value when it cannot be decoded', () => {
    expect(parseCookieHeader('d=%E0%A4%A')).toEqual({ d: '%E0%A4%A' });
  });
});
