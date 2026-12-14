/**
 * The site's absolute origin, for canonical links, Open Graph tags and
 * structured data. `SITE_URL` sets it in production. Without it (local dev, or
 * a deploy that forgot it) fall back to the request's own origin, so those URLs
 * stay absolute instead of turning relative, which search engines and social
 * previews ignore.
 */
export const useSiteUrl = (): string =>
  (useRuntimeConfig().public.siteUrl as string) || useRequestURL().origin;
