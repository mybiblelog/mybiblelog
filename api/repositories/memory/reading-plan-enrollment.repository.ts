import { ObjectId } from 'mongodb';
import type { ReadingPlanEnrollmentDocument } from '../../mongo/documents';
import {
  toReadingPlanEnrollmentRecord,
  toStoredEnrollmentFields,
  type ReadingPlanEnrollmentRepository,
} from '../reading-plan-enrollment.repository';
import type { ReadingPlanEnrollmentInput, ReadingPlanEnrollmentRecord } from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryReadingPlanEnrollmentRepository = (
  { readingPlanEnrollments }: MemoryStore,
): ReadingPlanEnrollmentRepository => {
  const findForOwner = (ownerId: string, id: string): ReadingPlanEnrollmentDocument | undefined => {
    const owner = oid(ownerId);
    const _id = oid(id);
    return readingPlanEnrollments.find((doc) => sameId(doc.owner, owner) && sameId(doc._id, _id));
  };

  return {
    async listByOwner(ownerId: string): Promise<ReadingPlanEnrollmentRecord[]> {
      const owner = oid(ownerId);
      return readingPlanEnrollments
        .filter((doc) => sameId(doc.owner, owner))
        .sort((a, b) => compareValues(a.createdAt, b.createdAt))
        .map(toReadingPlanEnrollmentRecord);
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<ReadingPlanEnrollmentRecord | null> {
      const doc = findForOwner(ownerId, id);
      return doc ? toReadingPlanEnrollmentRecord(doc) : null;
    },

    async create(ownerId: string, input: ReadingPlanEnrollmentInput): Promise<ReadingPlanEnrollmentRecord> {
      const now = new Date();
      const doc: ReadingPlanEnrollmentDocument = {
        _id: new ObjectId(),
        owner: oid(ownerId),
        ...toStoredEnrollmentFields(input),
        createdAt: now,
        updatedAt: now,
      };
      readingPlanEnrollments.push(doc);
      return toReadingPlanEnrollmentRecord(doc);
    },

    async replace(ownerId: string, id: string, input: ReadingPlanEnrollmentInput): Promise<ReadingPlanEnrollmentRecord | null> {
      const doc = findForOwner(ownerId, id);
      if (!doc) {
        return null;
      }
      Object.assign(doc, toStoredEnrollmentFields(input), { updatedAt: new Date() });
      return toReadingPlanEnrollmentRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const doc = findForOwner(ownerId, id);
      return doc ? removeWhere(readingPlanEnrollments, (item) => item === doc) : 0;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(readingPlanEnrollments, (doc) => sameId(doc.owner, owner));
    },
  };
};
