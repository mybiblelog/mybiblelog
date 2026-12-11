import type { LocaleCode } from '../platform/i18n.js';
import en from './locales/en/email.json' with { type: 'json' };
import de from './locales/de/email.json' with { type: 'json' };
import es from './locales/es/email.json' with { type: 'json' };
import fr from './locales/fr/email.json' with { type: 'json' };
import ko from './locales/ko/email.json' with { type: 'json' };
import pt from './locales/pt/email.json' with { type: 'json' };
import uk from './locales/uk/email.json' with { type: 'json' };

/**
 * Email copy, used only by the API. It lives with the other namespaces so
 * Crowdin and `i18n:verify-keys` handle it the same way, but it is not part
 * of `Resources`/`loadLocaleMessages` (and not exported from the package
 * barrel), so the web and mobile bundles never carry it. Placeholders are the
 * API's `{{name}}` syntax, not ICU.
 */
export type EmailStrings = typeof en;

export const emailStrings: Record<LocaleCode, EmailStrings> = { en, de, es, fr, ko, pt, uk };
