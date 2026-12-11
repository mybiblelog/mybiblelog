import { ObjectId } from 'mongodb';
import type { LogEntryDocument } from '../../mongo/documents';
import { toLogEntryRecord, type LogEntryRepository } from '../log-entry.repository';
import { assertValidLogEntryDate as assertValidDate, assertValidLogEntryRange as assertValidRange } from '../helpers/validators';
import type { LogEntryInput, LogEntryRecord } from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryLogEntryRepository = ({ logEntries }: MemoryStore): LogEntryRepository => {
  const byOwner = (ownerId: string): LogEntryDocument[] => {
    const owner = oid(ownerId);
    return logEntries.filter((doc) => sameId(doc.owner, owner));
  };

  const findForOwner = (ownerId: string, id: string): LogEntryDocument | undefined => {
    const owner = oid(ownerId);
    const _id = oid(id);
    return logEntries.find((doc) => sameId(doc.owner, owner) && sameId(doc._id, _id));
  };

  const newestFirst = (docs: LogEntryDocument[]) => [...docs].sort((a, b) => compareValues(b.date, a.date));

  return {
    async listByOwner(ownerId: string, range: { startDate?: string; endDate?: string } = {}): Promise<LogEntryRecord[]> {
      return byOwner(ownerId)
        .filter((doc) => (!range.startDate || doc.date >= range.startDate) && (!range.endDate || doc.date <= range.endDate))
        .map(toLogEntryRecord);
    },

    async listRecentByOwner(ownerId: string, limit = 10): Promise<LogEntryRecord[]> {
      return newestFirst(byOwner(ownerId)).slice(0, limit).map(toLogEntryRecord);
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<LogEntryRecord | null> {
      const doc = findForOwner(ownerId, id);
      return doc ? toLogEntryRecord(doc) : null;
    },

    async create(ownerId: string, input: LogEntryInput): Promise<LogEntryRecord> {
      assertValidDate(input.date);
      assertValidRange(input.startVerseId, input.endVerseId);
      const now = new Date();
      const doc: LogEntryDocument = {
        _id: new ObjectId(),
        owner: oid(ownerId),
        date: input.date,
        startVerseId: input.startVerseId,
        endVerseId: input.endVerseId,
        createdAt: now,
        updatedAt: now,
      };
      logEntries.push(doc);
      return toLogEntryRecord(doc);
    },

    async update(ownerId: string, id: string, patch: Partial<LogEntryInput>): Promise<LogEntryRecord | null> {
      const doc = findForOwner(ownerId, id);
      if (!doc) {
        return null;
      }
      // Validate against a draft so a rejected patch leaves the stored document untouched.
      const draft = { ...doc };
      if (patch.date) { assertValidDate(patch.date); draft.date = patch.date; }
      if (patch.startVerseId) { draft.startVerseId = patch.startVerseId; }
      if (patch.endVerseId) { draft.endVerseId = patch.endVerseId; }
      assertValidRange(draft.startVerseId, draft.endVerseId);
      Object.assign(doc, draft, { updatedAt: new Date() });
      return toLogEntryRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const doc = findForOwner(ownerId, id);
      return doc ? removeWhere(logEntries, (item) => item === doc) : 0;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(logEntries, (doc) => sameId(doc.owner, owner));
    },

    async countByOwner(ownerId: string): Promise<number> {
      return byOwner(ownerId).length;
    },

    async findLatestEntryDate(ownerId: string): Promise<string | null> {
      return newestFirst(byOwner(ownerId))[0]?.date ?? null;
    },

    async countDistinctOwnersOnDate(date: string): Promise<number> {
      return new Set(logEntries.filter((doc) => doc.date === date).map((doc) => doc.owner.toString())).size;
    },
  };
};
