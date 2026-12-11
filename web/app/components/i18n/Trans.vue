<template>
  <i18n-t :keypath="t.resolveKey(i18nKey)" scope="global" :tag="tag">
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps ?? {}" />
    </template>
  </i18n-t>
</template>

<script setup lang="ts">
import type { TFunction } from '~/composables/useTranslation';

// Rich text whose placeholders are filled by slots (links, bold text). Mirrors
// react-i18next's `<Trans t={t} i18nKey="...">`: the `t` from
// `useTranslation(ns, { keyPrefix })` carries the namespace and prefix, so call
// sites pass short keys, e.g. `<i18n-trans :t="t" i18n-key="intro" tag="p">`.
defineProps<{
  t: TFunction;
  i18nKey: string;
  tag?: string;
}>();
</script>
