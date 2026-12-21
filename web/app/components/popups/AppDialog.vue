<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="dialog.open" class="mbl-popup-modal">
        <div class="mbl-popup-modal__card" role="dialog">
          <div v-if="dialog.title" class="mbl-title mbl-title--4">
            {{ dialog.title }}
          </div>
          <div class="mbl-content">
            <p>{{ dialog.message }}</p>
          </div>
          <div v-if="dialog.type === 'alert'" class="mbl-button-group">
            <button class="mbl-button" :class="buttonClass" data-testid="dialog-ok" @click="dialog.closeAlert()">
              {{ dialog.buttonText || t('ok') }}
            </button>
          </div>
          <div v-if="dialog.type === 'confirm'" class="mbl-button-group app-dialog__actions">
            <button class="mbl-button" :class="confirmButtonClass" data-testid="dialog-confirm" @click="dialog.acceptConfirm()">
              {{ dialog.confirmButtonText || t('confirm') }}
            </button>
            <button class="mbl-button mbl-button--light" data-testid="dialog-cancel" @click="dialog.cancelConfirm()">
              {{ dialog.cancelButtonText || tc('actions.cancel') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { useDialogStore, type ButtonType } from '~/stores/dialog';

const { t } = useTranslation('layout', { keyPrefix: 'appDialog' });
const { t: tc } = useTranslation('common');
const dialog = useDialogStore();

const buttonTypeToClass = (type: ButtonType) => ({
  primary: 'mbl-button--primary',
  danger: 'mbl-button--danger',
}[type]);

const buttonClass = computed(() => buttonTypeToClass(dialog.buttonType));
const confirmButtonClass = computed(() => buttonTypeToClass(dialog.confirmButtonType));
</script>

<style scoped>
.app-dialog__actions {
  margin-top: var(--mbl-space-lg);
}
</style>
