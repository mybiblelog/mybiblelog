import { z } from 'zod';
import { Bible, isISODate } from '@mybiblelog/shared';
import { isValidObjectId } from '../repositories/helpers/ids';

/** A well-formed MongoDB ObjectId string. */
export const objectId = z.string().refine((id) => isValidObjectId(id));

/** Route params of the common `/:id` shape. */
export const objectIdParam = z.object({ id: objectId });

/** A strict `YYYY-MM-DD` date string. */
/** A real calendar date as `YYYY-MM-DD` (rejects `2024-02-30`, `2024-1-5`, timestamps). */
export const dateString = z.string().refine(isISODate);

/** A numeric verse id that exists in the Bible. */
export const verseId = z.number().int().refine((value) => Bible.verseExists(value));

/** An email address (matching the same loose pattern the schemas used). */
export const emailString = z.string().regex(/^\S+@\S+\.\S+$/);

/**
 * A USFM passage reference (e.g. "JHN.3.16-18", "PSA.23", "GEN"), parsed into
 * a single-book verse range. See `parseUsfmReference` in `@mybiblelog/shared`.
 */
export const USFM_PASSAGE_DESCRIPTION = 'USFM passage reference within one book, e.g. "JHN.3.16-18", "GEN.1.1-2.3", "PSA.23", "GEN.1-3", or "GEN". '
  + 'The range end may repeat the book ("GEN.1.1-GEN.2.3"). '
  + 'The 66 books from Genesis to Revelation follow NASB versification: '
  + 'Malachi has 4 chapters, 3 John has 14 verses, and Psalm titles are not numbered verses. '
  + 'Deuterocanonical books follow KJV-1611 Apocrypha versification, with Baruch 6 as the Letter of Jeremiah. '
  + 'The Greek additions to Esther and Daniel are separate books (ESG, S3Y, SUS, BEL), '
  + 'so EST and DAN keep their Hebrew-text verse counts.';

/** Parses a USFM reference inside a zod transform, reporting an invalid one on `ctx`. */
export const parseUsfmPassage = (value: string, ctx: z.RefinementCtx) => {
  const range = Bible.parseUsfmReference(value);
  if (!range) {
    ctx.addIssue({ code: 'custom' });
    return z.NEVER;
  }
  return range;
};

/** Left undescribed: each use site documents it, which keeps the docs from repeating the description. */
export const usfmPassage = z.string().transform(parseUsfmPassage);
