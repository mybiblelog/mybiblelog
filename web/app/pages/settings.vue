<template>
  <main>
    <div class="content-column">
      <header class="page-header">
        <h1 class="mbl-title mbl-title--3">
          {{ t('settings') }}
        </h1>
        <div class="mbl-dropdown narrow-screen mbl-dropdown--right" :class="menuOpen ? 'mbl-dropdown--active' : ''">
          <div class="mbl-dropdown__trigger" @click="toggleMenu">
            <button class="mbl-button" type="button" aria-haspopup="true">
              <span>{{ t('menu') }}</span>
            </button>
          </div>
          <div class="mbl-dropdown__menu" role="menu" @click="toggleMenu">
            <div class="mbl-dropdown__content">
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings')">
                {{ t('account') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-start')">
                {{ t('start_page') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-reading')">
                {{ t('reading') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-reminder')">
                {{ t('reminder') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-export')">
                {{ t('export') }}
              </NuxtLink>
              <NuxtLink class="mbl-dropdown__item" :to="localePath('settings-import')">
                {{ t('import') }}
              </NuxtLink>
            </div>
          </div>
        </div>
      </header>
      <div class="mbl-tabs wide-screen">
        <ul>
          <li>
            <NuxtLink :to="localePath('settings')">
              {{ t('account') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-start')">
              {{ t('start_page') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-reading')">
              {{ t('reading') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-reminder')">
              {{ t('reminder') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-export')">
              {{ t('export') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localePath('settings-import')">
              {{ t('import') }}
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

const { t } = useComponentI18n('pages/settings');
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
