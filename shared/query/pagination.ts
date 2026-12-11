export type OffsetPagination = {
  limit: number;
  /** 1-based. */
  page: number;
  size: number;
  totalPages: number;
};

const nonNegative = (value: unknown): number => Math.max(0, Number(value) || 0);

/** Total pages for `size` results at `limit` per page; always at least 1. */
export function totalPagesFor(size: number, limit: number): number {
  return Math.max(1, Math.ceil(nonNegative(size) / Math.max(1, limit)) || 1);
}

/** Clamps a requested 1-based page number into `1..totalPages`. */
export function clampPage(page: number, totalPages: number): number {
  return Math.min(Math.max(Number(page) || 1, 1), Math.max(1, totalPages));
}

/**
 * Derives page state from a server's offset/limit/size pagination meta. Values
 * are coerced leniently (missing or non-numeric become 0) so a malformed meta
 * block yields page 1 of 1 instead of NaN.
 */
export function paginationFromMeta(meta: { offset?: unknown; limit: number; size?: unknown }): OffsetPagination {
  const limit = Math.max(1, Number(meta.limit) || 1);
  const size = nonNegative(meta.size);
  return {
    limit,
    page: Math.floor(nonNegative(meta.offset) / limit) + 1,
    size,
    totalPages: totalPagesFor(size, limit),
  };
}
