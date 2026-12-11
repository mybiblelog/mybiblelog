<template>
  <main role="main">
    <ContentRenderer v-if="page" :value="page" />
    <content-page-footer />
  </main>
</template>

<script setup lang="ts">
import ContentPageFooter from '~/components/content/PageFooter.vue';
import { useAuthStore } from '~/stores/auth';

definePageMeta({ contentPage: true });

const authStore = useAuthStore();
const localePath = useLocalePath();
const { locale } = useTranslation('content');
const config = useRuntimeConfig();

if (authStore.loggedIn) {
  await navigateTo(localePath('start'));
}

const { data: page } = await useAsyncData(
  () => `home-${locale.value}`,
  () => queryCollection('content').path(`/${locale.value}`).first(),
  { watch: [locale] },
);

if (!page.value) {
  throw createError({ statusCode: 404, message: 'Page not found' });
}

const siteUrl = config.public.siteUrl as string;
const ldJson = page.value?.ld_json as { name?: string; description?: string } | undefined;

useContentSeo({
  path: '',
  locale,
  seoTitle: page.value?.seo?.title,
  seoDescription: page.value?.seo?.description,
  ogTitle: page.value?.og?.title || page.value?.seo?.title,
  ogDescription: page.value?.og?.description || page.value?.seo?.description,
  structuredData: ldJson
    ? {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: ldJson.name,
      description: ldJson.description,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Any modern web browser',
      softwareVersion: '1.0',
      url: siteUrl,
      screenshot: [
        `${siteUrl}/screenshots/${locale.value}/sc7-bible-progress.webp`,
        `${siteUrl}/screenshots/${locale.value}/sc17-deuterocanonical.webp`,
        `${siteUrl}/screenshots/${locale.value}/sc12-checklist.webp`,
        `${siteUrl}/screenshots/${locale.value}/sc10-notes.webp`,
        `${siteUrl}/screenshots/${locale.value}/sc9-calendar.webp`,
        `${siteUrl}/screenshots/${locale.value}/sc4-daily-goal.webp`,
      ],
      offers: {
        '@type': 'Offer',
        price: 'Free',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: siteUrl,
      },
    }
    : null,
});
</script>

<style>
.icon {
  display: inline !important;
}
</style>
