import { buildResultsSummary, clampPage, paginationFromMeta, totalPagesFor } from '@mybiblelog/shared';

/**
 * Manages fixed-page-size pagination for a server-backed list: current page,
 * total size, derived total-pages/offset, a results summary (via
 * `buildResultsSummary`), and page navigation that reloads and optionally
 * scrolls to top. Used by the admin feedback page and available to other
 * offset/limit paginated views.
 *
 * `load` is the caller's fetch for the current page — it reads `offset`/`page`
 * and should call `applyServerMeta` / set `size` + `pageLength` with the result.
 */
export function usePagedResource(opts: {
  limit: number;
  load: () => void | Promise<void>;
  scrollToTopOnPageChange?: boolean;
}) {
  const page = ref(1);
  const size = ref(0);
  const pageLength = ref(0);

  const totalPages = computed(() => totalPagesFor(size.value, opts.limit));
  const offset = computed(() => (page.value - 1) * opts.limit);

  const summary = computed(() => buildResultsSummary({
    total: size.value,
    offset: offset.value,
    limit: opts.limit,
    pageLength: pageLength.value,
  }));

  /** Sync page/size from a server pagination meta block after a load. */
  function applyServerMeta(meta: { offset?: number; size?: number }, currentPageLength: number) {
    const pagination = paginationFromMeta({ offset: meta.offset, size: meta.size, limit: opts.limit });
    size.value = pagination.size;
    pageLength.value = Math.max(0, Number(currentPageLength) || 0);
    page.value = pagination.page;
  }

  function goToPage(next: number) {
    const clamped = clampPage(next, totalPages.value);
    if (clamped === page.value) { return; }
    page.value = clamped;
    const result = opts.load();
    if (opts.scrollToTopOnPageChange && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return result;
  }

  /** Reset to the first page (e.g. after changing filters). */
  function reset() {
    page.value = 1;
  }

  return { page, size, pageLength, totalPages, offset, summary, applyServerMeta, goToPage, reset };
}
