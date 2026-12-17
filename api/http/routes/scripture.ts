import { z } from 'zod';
import { type RouteDefinition } from '../types';
import { USFM_PASSAGE_DESCRIPTION } from '../../validation/primitives';
import { getScripturePassage } from '../handlers/scripture';

/**
 * Framework-neutral route table for the scripture endpoints. The handler parses
 * its passage query parameters inline, so the `docs.request.query` schema below
 * is a documentation-only mirror of that contract (used solely by the OpenAPI
 * generator). See `api/http/openapi/generate.ts`.
 */
const tags = ['Scripture'];

// Documentation-only schema mirroring the query the handler parses by hand.
const passageQuerySchema = z.object({
  passage: z.string().optional().describe(`Passage to read. ${USFM_PASSAGE_DESCRIPTION} Required unless both verse IDs are sent; if both forms are sent they must name the same range (passage_conflict).`),
  startVerseId: z.coerce.number().int().optional().describe('Integer ID of the first verse; required with endVerseId when `passage` is absent'),
  endVerseId: z.coerce.number().int().optional().describe('Integer ID of the last verse, in the same book as `startVerseId`'),
  bibleVersion: z.string().optional(),
});

// Mirrors `ScripturePassageChunk` in @mybiblelog/shared, for the OpenAPI document.
const verseSegmentSchema = z.union([
  z.object({
    kind: z.literal('text'),
    text: z.string(),
    wordsOfJesus: z.boolean().optional(),
    poem: z.number().int().optional().describe('Poetry indent level'),
  }),
  z.object({ kind: z.literal('line_break') }),
]);

const passageBlockSchema = z.union([
  z.object({ type: z.literal('section_heading'), chapter: z.number().int(), text: z.string() }),
  z.object({
    type: z.literal('verse'),
    chapter: z.number().int(),
    number: z.number().int(),
    segments: z.array(verseSegmentSchema),
  }),
]);

const passageChunkSchema = z.object({
  blocks: z.array(passageBlockSchema).describe('Section headings and verses, in reading order'),
  translation: z.object({
    name: z.string().describe('The served text\'s own name'),
    licenseUrl: z.string(),
    requestedVersion: z.string().describe('The Bible version the text was requested in'),
    isSubstitute: z.boolean().describe('True when the requested version isn\'t available and another text is served in its place'),
  }),
  next: z.object({
    startVerseId: z.number().int(),
    endVerseId: z.number().int(),
    passage: z.string(),
  }).nullable().describe('Where the passage continues, or null when this chunk ends it'),
});

export const scriptureRoutes: RouteDefinition[] = [
  {
    method: 'GET',
    path: '/scripture/passage',
    handler: getScripturePassage,
    docs: {
      summary: 'Get one chunk of passage text for a verse range',
      tags,
      request: { query: passageQuerySchema },
      response: {
        description:
          'One chunk of passage blocks plus a continuation cursor (`next`: `startVerseId`, `endVerseId` and USFM `passage`) when more chapters remain',
        schema: passageChunkSchema,
      },
      errors: [400, 401, 502],
    },
  },
];
