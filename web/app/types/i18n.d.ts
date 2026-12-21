import type { Resources } from '@mybiblelog/shared';

declare module 'vue-i18n' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- interface merging is how vue-i18n takes the message schema
  export interface DefineLocaleMessage extends Resources {}
}

export {};
