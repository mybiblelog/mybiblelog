import { apiErrorKey, translateApiError, type ApiErrorDetail } from '@mybiblelog/shared';
import { createTranslator, type I18nLike } from '~/helpers/translator';

export type TranslateApiError = string | ApiErrorDetail;
export type Terr = (error: TranslateApiError, componentProperties?: Record<string, unknown>) => string;

/**
 * `$terr`: Nuxt binding for the framework-free `translateApiError`. An
 * unknown code renders the generic unknown-error message, not a raw key.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const translator = createTranslator(nuxtApp.$i18n as unknown as I18nLike);

  const $terr: Terr = (error, componentProperties = {}) => {
    if (typeof error === 'string') { return error; }
    return translateApiError(error, translator, componentProperties)
      ?? translator.t(apiErrorKey('unknown_error'));
  };

  return { provide: { terr: $terr } };
});
