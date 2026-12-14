<template>
  <main>
    <div class="content-column">
      <header class="page-header">
        <h1 class="mbl-title mbl-title--3">
          {{ t('settings') }}
        </h1>
        <div class="mbl-dropdown narrow-screen mbl-dropdown--right" :class="menuOpen ? 'mbl-dropdown--active' : ''">
          <div class="mbl-dropdown__trigger" @click="toggleMenu">
            <button class="mbl-button" type="button" aria-haspopup="true" :aria-expanded="menuOpen">
              <span>{{ tc('nav.menu') }}</span>
            </button>
          </div>
          <div class="mbl-dropdown__menu" role="menu" @click="toggleMenu">
            <div class="mbl-dropdown__content">
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings')">
                {{ tc('nav.account') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-start')">
                {{ ts('sections.start_page') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-reading')">
                {{ ts('sections.reading') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-reminder')">
                {{ ts('sections.reminder') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-export')">
                {{ ts('sections.export') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-import')">
                {{ ts('sections.import') }}
              </NuxtLink>
            </div>
          </div>
        </div>
      </header>
      <div class="mbl-tabs wide-screen">
        <ul>
          <li>
            <NuxtLink :to="localePath('settings')">
              {{ tc('nav.account') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-start')">
              {{ ts('sections.start_page') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-reading')">
              {{ ts('sections.reading') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-reminder')">
              {{ ts('sections.reminder') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-export')">
              {{ ts('sections.export') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-import')">
              {{ ts('sections.import') }}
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
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const { t } = useTranslation('settings', { keyPrefix: 'settingsLayoutPage' });
const { t: tc } = useTranslation('common');
const { t: ts } = useTranslation('settings');
const localePath = useLocalePath();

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
