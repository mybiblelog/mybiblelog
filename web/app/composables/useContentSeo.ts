/**
 * Generates canonical + hreflang + og head tags for content pages
 * (pages/[slug].vue and pages/about/[slug].vue).
 */
export function useContentSeo(options: {
  path: string; // canonical path segment e.g. '' or '/about/overview' or '/faq'
  locale: Ref<string> | ComputedRef<string>;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  noIndex?: boolean;
  ogType?: 'website' | 'article';
  // Locales this page exists in; limits the hreflang alternates so English-only
  // pages don't point search engines at 404s. Defaults to every site locale.
  locales?: string[];
  structuredData?: Record<string, unknown> | Record<string, unknown>[] | null;
}) {
  const config = useRuntimeConfig();
  const { locale } = options;

  const siteUrl = useSiteUrl();
  const siteLocales = options.locales ?? (config.public.locales as string[]);

  const localePathSegment = computed(() =>
    locale.value === 'en' ? '' : `/${locale.value}`,
  );

  const canonicalHref = computed(() =>
    `${siteUrl}${localePathSegment.value}${options.path}`,
  );

  // unhead v3 discriminates its link union on a literal `rel`, so these have to
  // be `as const` — a widened `string` matches no member and fails to type-check.
  const hreflangLinks = computed(() =>
    [
      ...siteLocales.map((loc: string) => {
        const seg = loc === 'en' ? '' : `/${loc}`;
        return { rel: 'alternate' as const, hreflang: loc, href: `${siteUrl}${seg}${options.path}` };
      }),
      ...(siteLocales.includes('en')
        ? [{ rel: 'alternate' as const, hreflang: 'x-default', href: `${siteUrl}${options.path}` }]
        : []),
    ],
  );

  // unhead v3's meta union discriminates on which of name/property/http-equiv/charset
  // is present, so a bare `Record<string, string>` matches no member.
  const headMeta: ({ name: string; content: string } | { property: string; content: string })[] = [];
  if (options.noIndex) {
    headMeta.push({ name: 'robots', content: 'noindex' });
  }
  if (options.seoDescription) {
    headMeta.push({ name: 'description', content: options.seoDescription });
  }
  if (options.ogTitle) {
    headMeta.push({ property: 'og:title', content: options.ogTitle });
  }
  if (options.ogDescription) {
    headMeta.push({ property: 'og:description', content: options.ogDescription });
  }
  // public/share.jpg. Declaring its size lets social platforms lay out the
  // preview before fetching the image.
  headMeta.push({ property: 'og:image', content: `${siteUrl}/share.jpg` });
  headMeta.push({ property: 'og:image:width', content: '1200' });
  headMeta.push({ property: 'og:image:height', content: '630' });
  headMeta.push({ property: 'og:type', content: options.ogType ?? 'website' });
  // unhead's dev checks call twitter:* tags deprecated in favour of Open Graph,
  // but X still reads `twitter:card` to choose the large-image layout; without
  // it, shared links fall back to the small "summary" card.
  headMeta.push({ name: 'twitter:card', content: 'summary_large_image' });

  const structuredData = options.structuredData
    ? (Array.isArray(options.structuredData) ? options.structuredData : [options.structuredData])
    : [];
  const scripts = structuredData.map(data => ({
    type: 'application/ld+json' as const,
    innerHTML: JSON.stringify(data),
  }));

  useHead(() => ({
    title: options.seoTitle ?? undefined,
    link: [
      { rel: 'canonical', href: canonicalHref.value },
      ...hreflangLinks.value,
    ],
    meta: [...headMeta, { property: 'og:url', content: canonicalHref.value }],
    script: scripts,
  }));
}
