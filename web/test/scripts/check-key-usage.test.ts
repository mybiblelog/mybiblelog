import { describe, expect, it } from 'vitest';
import { findBindings, scanSource, stripComments, type Catalog } from '../../scripts/i18n/check-key-usage';

const catalog: Catalog = {
  namespaces: new Set(['common', 'log', 'errors']),
  keys: new Set([
    'common.actions.save',
    'common.status.loading',
    'log.logEntry.verse',
    'log.logEntry.intro',
    'log.logEntry.status.open',
    'log.logEntry.status.closed',
    'errors.api_error.not_found',
    'errors.api_error.required',
  ]),
};

const scan = (source: string, allowlist = {}) => scanSource('components/X.vue', source, catalog, allowlist);

describe('check-key-usage', () => {
  it('reads plain, prefixed and renamed bindings', () => {
    const b = findBindings(`
      const { t, te } = useTranslation('log', { keyPrefix: 'logEntry' });
      const { t: tc } = useTranslation('common');`);
    expect(b.get('t')).toEqual({ ns: 'log', prefix: 'logEntry', kind: 't' });
    expect(b.get('te')).toEqual({ ns: 'log', prefix: 'logEntry', kind: 'te' });
    expect(b.get('tc')).toEqual({ ns: 'common', prefix: '', kind: 't' });
  });

  it('resolves literal keys in script and template through their binding', () => {
    const r = scan(`<template>{{ t('verse', 2) }} {{ tc("actions.save") }}</template>
      <script setup>
      const { t } = useTranslation('log', { keyPrefix: 'logEntry' });
      const { t: tc } = useTranslation('common');
      </script>`);
    expect(r.missing).toEqual([]);
    expect([...r.used].sort()).toEqual(['common.actions.save', 'log.logEntry.verse']);
  });

  it('reports keys missing from the catalog with a line number', () => {
    const r = scan(`const { t } = useTranslation('common');\nt('actions.nope');`);
    expect(r.missing).toEqual([{ file: 'components/X.vue', line: 2, message: 'missing key "common.actions.nope"' }]);
  });

  it('resolves <i18n-trans> keys and t.resolveKey()', () => {
    const r = scan(`<i18n-trans :t="t" i18n-key="intro" tag="p" />
      <i18n-t scope="global" :keypath="t.resolveKey('verse')" />
      <script setup>const { t } = useTranslation('log', { keyPrefix: 'logEntry' });</script>`);
    expect(r.missing).toEqual([]);
    expect([...r.used].sort()).toEqual(['log.logEntry.intro', 'log.logEntry.verse']);
  });

  it('flags dynamic keys unless allowlisted, and expands allowlisted subtrees', () => {
    const source = 'const { t } = useTranslation(\'log\', { keyPrefix: \'logEntry\' });\nt(`status.${s}`);';
    expect(scan(source).dynamic).toHaveLength(1);
    const r = scan(source, { 'components/X.vue': { '`status.${s}`': ['status.*'] } });
    expect(r.dynamic).toEqual([]);
    expect([...r.used].sort()).toEqual(['log.logEntry.status.closed', 'log.logEntry.status.open']);
  });

  it('checks full global keys passed to $t / unbound t, but not short keys outside a binding', () => {
    const r = scan(`{{ $t('errors.api_error.not_found') }} {{ t('reading') }} {{ i18n.t('errors.api_error.gone') }}`);
    expect([...r.used]).toEqual(['errors.api_error.not_found']);
    expect(r.missing.map(f => f.message)).toEqual(['missing key "errors.api_error.gone"']);
  });

  it('ignores comments', () => {
    const r = scan(`// t('actions.nope')\n/* <i18n-trans :t="t" i18n-key="x"> */`);
    expect(r.missing).toEqual([]);
    expect(stripComments('a // b\nc')).toBe('a     \nc');
  });
});

describe('check-key-usage indirect keys', () => {
  it('marks keys listed under "*" as used', () => {
    const r = scan('const x = 1;', { 'components/X.vue': { '*': ['log.logEntry.intro'] } });
    expect([...r.used]).toEqual(['log.logEntry.intro']);
    expect(r.missing).toEqual([]);
  });
});
