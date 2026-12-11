import { describe, expect, it } from 'vitest';
import { describeReadingSuggestion, translateApiError } from './describe.js';
import type { Translator } from '../platform/translator.js';

const fake = (known: string[] = []): Translator & { calls: unknown[][] } => {
  const calls: unknown[][] = [];
  return {
    locale: 'en',
    calls,
    t: (key, params) => {
      calls.push([key, params]);
      return params ? `${key} ${JSON.stringify(params)}` : key;
    },
    te: key => known.includes(key),
  };
};

describe('translateApiError', () => {
  it('translates errors.api_error.<code> with the detail properties, never the field', () => {
    const tr = fake(['errors.api_error.min_length']);
    translateApiError({ field: null, code: 'min_length', properties: { minlength: 8 } }, tr, { extra: 1 });
    expect(tr.calls).toEqual([['errors.api_error.min_length', { minlength: 8, extra: 1 }]]);
  });

  it('returns null when the translator knows the code has no message', () => {
    expect(translateApiError({ field: null, code: 'teapot' }, fake())).toBeNull();
  });

  it('translates when the translator cannot check for a key', () => {
    const { te: _te, ...noTe } = fake();
    expect(translateApiError({ field: null, code: 'not_found' }, noTe)).toBe('errors.api_error.not_found {}');
  });
});

describe('describeReadingSuggestion', () => {
  it('maps reading paths to their messages', () => {
    const tr = fake();
    expect(describeReadingSuggestion({ kind: 'path', path: 'nt' }, tr)).toBe('reading.reading_suggestion.new_testament');
    expect(describeReadingSuggestion({ kind: 'path', path: 'ot' }, tr)).toBe('reading.reading_suggestion.old_testament');
    expect(describeReadingSuggestion({ kind: 'path', path: 'wisdom' }, tr)).toBe('reading.reading_suggestion.wisdom');
  });

  it('describes a continuation with the date and passage, capitalized', () => {
    const tr: Translator = {
      locale: 'en',
      t: (_key, params) => `${String(params?.display_date)} you read ${String(params?.passage)}`,
    };
    const lastRead = { date: '2000-01-01', startVerseId: 101001001, endVerseId: 101001031 };
    const text = describeReadingSuggestion({ kind: 'continue', lastRead }, tr);
    expect(text).toMatch(/^[A-Z0-9].* you read Genesis 1$/);
  });
});
