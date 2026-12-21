<template>
  <main>
    <div class="content-column">
      <header class="page-header">
        <h1 class="mbl-title mbl-title--3">
          {{ t('insights') }}
        </h1>
        <div class="mbl-dropdown narrow-screen mbl-dropdown--right" :class="menuOpen ? 'mbl-dropdown--active' : ''">
          <div class="mbl-dropdown__trigger" @click="toggleMenu">
            <button class="mbl-button" type="button" aria-haspopup="true" :aria-expanded="menuOpen">
              <span>{{ tc('nav.menu') }}</span>
            </button>
          </div>
          <div class="mbl-dropdown__menu" role="menu" @click="toggleMenu">
            <div class="mbl-dropdown__content">
              <NuxtLink class="mbl-dropdown__item" :to="localePath('insights')">
                {{ ti('sections.activity') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('insights-books')">
                {{ tc('insights.books') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('insights-frequency')">
                {{ ti('sections.frequency') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('insights-trend')">
                {{ ti('sections.trend') }}
              </NuxtLink>
            </div>
          </div>
        </div>
      </header>
      <div class="mbl-tabs wide-screen">
        <ul>
          <li>
            <NuxtLink :to="localePath('insights')">
              {{ ti('sections.activity') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('insights-books')">
              {{ tc('insights.books') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('insights-frequency')">
              {{ ti('sections.frequency') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('insights-trend')">
              {{ ti('sections.trend') }}
            </NuxtLink>
          </li>
        </ul>
      </div>
      <NuxtPage />
    </div>
  </main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: ['auth'] });

const { t } = useTranslation('insights', { keyPrefix: 'insightsLayoutPage' });
const { t: tc } = useTranslation('common');
const { t: ti } = useTranslation('insights');
const localePath = useLocalePath();

useHead({
  title: () => t('insights'),
  meta: [{ name: 'robots', content: 'noindex' }],
});

const menuOpen = ref(false);
function toggleMenu() { menuOpen.value = !menuOpen.value; }
</script>

<style scoped>
.narrow-screen { display: block; }
.wide-screen { display: none; }

@mixin mbl-wide {
  .narrow-screen { display: none; }
  .wide-screen { display: block; }
}
</style>
