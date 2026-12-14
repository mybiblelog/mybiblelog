import { createConfigForNuxt } from '@nuxt/eslint-config/flat';
import { core, style, typescript } from '../eslint.base.mjs';

export default createConfigForNuxt()
  .prepend({
    ignores: ['.nuxt/', '.output/', '.data/', 'content/', 'public/'],
  })
  .append(core, style, typescript, {
    name: 'mbl/web',
    rules: {
      'vue/component-name-in-template-casing': ['error', 'kebab-case', { registeredComponentsOnly: true }],
    },
  }, {
    // UI strings live in shared/i18n so they load per locale and work outside
    // Vue (mobile, a React port); see docs/i18n/overview.md.
    name: 'mbl/web/i18n',
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/composables/useTranslation.ts', 'app/helpers/translator.ts'],
    rules: {
      'vue/no-restricted-block': ['error', {
        element: 'i18n',
        message: 'Put strings in shared/i18n/locales/<locale>/<namespace>.json, not an <i18n> block.',
      }],
      'no-restricted-syntax': ['error', {
        selector: 'CallExpression[callee.name="useI18n"]',
        message: 'Use useTranslation(ns, { keyPrefix }) (or useTranslator() outside components) instead of useI18n().',
      }],
    },
  }, {
    name: 'mbl/web/stores-i18n',
    files: ['app/stores/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: 'MemberExpression[property.name="$i18n"]',
        message: 'Stores translate through a Translator (useTranslator() / createTranslator()), not $i18n.',
      }, {
        selector: 'CallExpression[callee.name="useI18n"]',
        message: 'Use useTranslation(ns, { keyPrefix }) (or useTranslator() outside components) instead of useI18n().',
      }],
    },
  }, {
    name: 'mbl/web/scripts',
    files: ['scripts/**'],
    rules: {
      'no-console': 'off',
    },
  });
