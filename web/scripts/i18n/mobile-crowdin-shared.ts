/**
 * Paths and helpers shared by the mobile Crowdin export/import scripts.
 */
import path from 'node:path';

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function mobileLocalesDir(nuxtRoot: string): string {
  return path.join(nuxtRoot, '..', 'mobile', 'src', 'i18n');
}

/** Flat per-locale mobile bundles for crowdin.mobile.yml (gitignored with the rest of crowdin/). */
export function mobileCrowdinDir(nuxtRoot: string): string {
  return path.join(nuxtRoot, 'i18n', 'locales', 'crowdin', 'mobile');
}
