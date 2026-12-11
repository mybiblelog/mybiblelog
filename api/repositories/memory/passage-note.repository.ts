import { ObjectId } from 'mongodb';
import { Bible } from '@mybiblelog/shared';
import type { PassageNoteDocument, PassageSubdocument } from '../../mongo/documents';
import {
  NO_PASSAGE_SORT_KEY,
  toPassageNoteRecord,
  toPassageRecords,
  toPassageSubdocuments,
  type PassageNoteRepository,
} from '../passage-note.repository';
import { assertValidPassageNote } from '../helpers/validators';
import type {
  PassageNoteInput,
  PassageNoteRecord,
  PassageNoteSearchQuery,
  PassageNoteSearchResultItem,
} from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

/**
 * The passage predicate behind the passage filter and the `passage` sort key,
 * matching `passageMatchBounds`/`passageMatchExpression` in the Mongo repository.
 * `null` when no passage filter is set.
 */
const passageMatcher = (query: PassageNoteSearchQuery): ((passage: PassageSubdocument) => boolean) | null => {
  const { filterPassageStartVerseId: start, filterPassageEndVerseId: end } = query;
  if (!(start && end)) {
    return null;
  }
  if (query.filterPassageMatching === 'exclusive') {
    return (passage) => passage.startVerseId >= start && passage.endVerseId <= end;
  }
  return (passage) => passage.startVerseId <= end && passage.endVerseId >= start;
};

/** Lower-cases and strips diacritics, approximating Mongo's case/diacritic-insensitive text index. */
const normalizeText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const toWords = (text: string): string[] => normalizeText(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Approximates a Mongo `$text` search: matches when any plain term is a word of
 * the content, every "quoted phrase" appears in it, and no -negated term does.
 * Unlike Mongo there is no stemming or stop-word removal, so e.g. "graces" does
 * not match "grace".
 */
const textMatcher = (searchText: string): ((content: string) => boolean) => {
  const phrases: string[] = [];
  const remainder = searchText.replace(/"([^"]*)"/g, (_match, phrase: string) => {
    const normalized = normalizeText(phrase).trim();
    if (normalized) {
      phrases.push(normalized);
    }
    return ' ';
  });
  const terms: string[] = [];
  const negated: string[] = [];
  for (const token of remainder.split(/\s+/).filter(Boolean)) {
    const target = token.startsWith('-') ? negated : terms;
    target.push(...toWords(token.replace(/^-/, '')));
  }

  return (content) => {
    const words = new Set(toWords(content));
    const normalizedContent = normalizeText(content);
    if (negated.some((term) => words.has(term))) {
      return false;
    }
    if (!phrases.every((phrase) => normalizedContent.includes(phrase))) {
      return false;
    }
    // Mongo requires at least one positive term or phrase to match.
    return phrases.length > 0 || terms.some((term) => words.has(term));
  };
};

const sameTags = (a: ObjectId[], b: ObjectId[]): boolean =>
  a.length === b.length && a.every((tag, i) => tag.equals(b[i]!));

const hasTag = (tags: ObjectId[], tag: ObjectId): boolean => tags.some((candidate) => candidate.equals(tag));

export const createMemoryPassageNoteRepository = ({ passageNotes }: MemoryStore): PassageNoteRepository => {
  const byOwner = (ownerId: string): PassageNoteDocument[] => {
    const owner = oid(ownerId);
    return passageNotes.filter((doc) => sameId(doc.owner, owner));
  };

  const findForOwner = (ownerId: string, id: string): PassageNoteDocument | undefined => {
    const owner = oid(ownerId);
    const _id = oid(id);
    return passageNotes.find((doc) => sameId(doc.owner, owner) && sameId(doc._id, _id));
  };

  const searchFilter = (query: PassageNoteSearchQuery): ((doc: PassageNoteDocument) => boolean) => {
    const filterTags = query.filterTags.map(oid);
    const matchesPassage = passageMatcher(query);
    const matchesText = query.searchText ? textMatcher(query.searchText) : null;

    return (doc) => {
      if (filterTags.length || query.filterTagMatching === 'exact') {
        if (query.filterTagMatching === 'any' && !filterTags.some((tag) => hasTag(doc.tags, tag))) {
          return false;
        }
        if (query.filterTagMatching === 'all' && !filterTags.every((tag) => hasTag(doc.tags, tag))) {
          return false;
        }
        if (query.filterTagMatching === 'exact' && !sameTags(doc.tags, filterTags)) {
          return false;
        }
      }
      if (matchesPassage && !doc.passages.some(matchesPassage)) {
        return false;
      }
      if (matchesText && !matchesText(doc.content)) {
        return false;
      }
      return true;
    };
  };

  return {
    async search(ownerId: string, query: PassageNoteSearchQuery): Promise<{ results: PassageNoteSearchResultItem[]; total: number }> {
      const matching = byOwner(ownerId).filter(searchFilter(query));
      const matchesPassage = passageMatcher(query) ?? (() => true);

      const passageSortKey = (doc: PassageNoteDocument): number => {
        const starts = doc.passages.filter(matchesPassage).map((passage) => passage.startVerseId);
        return starts.length ? Math.min(...starts) : NO_PASSAGE_SORT_KEY;
      };

      const sorted = query.sortOn === 'passage'
        // createdAt/_id break ties so paging stays stable across requests
        ? [...matching].sort((a, b) =>
          query.sortDirection * compareValues(passageSortKey(a), passageSortKey(b)) ||
          compareValues(b.createdAt, a.createdAt) ||
          compareValues(a._id.toHexString(), b._id.toHexString()))
        : [...matching].sort((a, b) => query.sortDirection * compareValues(a[query.sortOn as 'createdAt'], b[query.sortOn as 'createdAt']));

      const results = sorted.slice(query.offset, query.offset + query.limit).map((doc) => ({
        content: doc.content,
        passages: toPassageRecords(doc.passages),
        tags: doc.tags.map(String),
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        id: doc._id.toString(),
      }));

      return { results, total: matching.length };
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<PassageNoteRecord | null> {
      const doc = findForOwner(ownerId, id);
      return doc ? toPassageNoteRecord(doc) : null;
    },

    async create(ownerId: string, input: PassageNoteInput): Promise<PassageNoteRecord> {
      const content = (input.content ?? '').trim();
      const inputPassages = input.passages ?? [];
      assertValidPassageNote(inputPassages, content);
      const now = new Date();
      const doc: PassageNoteDocument = {
        _id: new ObjectId(),
        owner: oid(ownerId),
        content,
        passages: toPassageSubdocuments(inputPassages),
        tags: (input.tags ?? []).map(oid),
        createdAt: now,
        updatedAt: now,
      };
      passageNotes.push(doc);
      return toPassageNoteRecord(doc);
    },

    async update(ownerId: string, id: string, patch: PassageNoteInput): Promise<PassageNoteRecord | null> {
      const doc = findForOwner(ownerId, id);
      if (!doc) {
        return null;
      }
      // Validate against a draft so a rejected patch leaves the stored document untouched.
      const draft = { ...doc };
      if (typeof patch.content === 'string') { draft.content = patch.content.trim(); }
      if (patch.passages) { draft.passages = toPassageSubdocuments(patch.passages); }
      if (patch.tags) { draft.tags = patch.tags.map(oid); }
      assertValidPassageNote(draft.passages, draft.content);
      Object.assign(doc, draft, { updatedAt: new Date() });
      return toPassageNoteRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const doc = findForOwner(ownerId, id);
      return doc ? removeWhere(passageNotes, (item) => item === doc) : 0;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(passageNotes, (doc) => sameId(doc.owner, owner));
    },

    async countByBook(ownerId: string): Promise<Record<string, number>> {
      const notes = byOwner(ownerId);
      const counts: Record<string, number> = {};
      for (const { bibleOrder } of Bible.getAllBooks()) {
        const first = Bible.getFirstBookVerseId(bibleOrder);
        const last = Bible.getLastBookVerseId(bibleOrder);
        counts[bibleOrder] = notes.filter((note) =>
          note.passages.some((passage) => passage.startVerseId >= first && passage.endVerseId <= last)).length;
      }
      return counts;
    },

    async countByTag(tagId: string): Promise<number> {
      const tag = oid(tagId);
      return passageNotes.filter((doc) => hasTag(doc.tags, tag)).length;
    },

    async countByTags(tagIds: string[]): Promise<Record<string, number>> {
      const counts: Record<string, number> = {};
      for (const tagId of tagIds) {
        const tag = oid(tagId);
        // Like the Mongo $unwind/$group, a tag listed twice on one note counts twice.
        counts[tagId] = passageNotes.reduce((sum, doc) => sum + doc.tags.filter((t) => t.equals(tag)).length, 0);
      }
      return counts;
    },

    async countByOwner(ownerId: string): Promise<number> {
      return byOwner(ownerId).length;
    },

    async findLatestCreatedAt(ownerId: string): Promise<Date | null> {
      const latest = byOwner(ownerId).sort((a, b) => compareValues(b.createdAt, a.createdAt))[0];
      return latest?.createdAt ?? null;
    },

    async countDistinctOwnersCreatedBetween(start: Date, end: Date): Promise<number> {
      return new Set(passageNotes
        .filter((doc) => doc.createdAt >= start && doc.createdAt <= end)
        .map((doc) => doc.owner.toString())).size;
    },
  };
};
