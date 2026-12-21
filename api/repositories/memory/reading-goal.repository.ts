import { ObjectId } from 'mongodb';
import type { ReadingGoalDocument } from '../../mongo/documents';
import {
  toReadingGoalRecord,
  toStoredFields,
  type ReadingGoalRepository,
} from '../reading-goal.repository';
import type { ReadingGoalInput, ReadingGoalRecord } from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryReadingGoalRepository = ({ readingGoals }: MemoryStore): ReadingGoalRepository => {
  const findForOwner = (ownerId: string, id: string): ReadingGoalDocument | undefined => {
    const owner = oid(ownerId);
    const _id = oid(id);
    return readingGoals.find((doc) => sameId(doc.owner, owner) && sameId(doc._id, _id));
  };

  return {
    async listByOwner(ownerId: string): Promise<ReadingGoalRecord[]> {
      const owner = oid(ownerId);
      return readingGoals
        .filter((doc) => sameId(doc.owner, owner))
        .sort((a, b) => compareValues(a.createdAt, b.createdAt))
        .map(toReadingGoalRecord);
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<ReadingGoalRecord | null> {
      const doc = findForOwner(ownerId, id);
      return doc ? toReadingGoalRecord(doc) : null;
    },

    async create(ownerId: string, input: ReadingGoalInput): Promise<ReadingGoalRecord> {
      const now = new Date();
      const doc: ReadingGoalDocument = {
        _id: new ObjectId(),
        owner: oid(ownerId),
        ...toStoredFields(input),
        createdAt: now,
        updatedAt: now,
      };
      readingGoals.push(doc);
      return toReadingGoalRecord(doc);
    },

    async replace(ownerId: string, id: string, input: ReadingGoalInput): Promise<ReadingGoalRecord | null> {
      const doc = findForOwner(ownerId, id);
      if (!doc) {
        return null;
      }
      Object.assign(doc, toStoredFields(input), { updatedAt: new Date() });
      return toReadingGoalRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const doc = findForOwner(ownerId, id);
      return doc ? removeWhere(readingGoals, (item) => item === doc) : 0;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(readingGoals, (doc) => sameId(doc.owner, owner));
    },
  };
};
