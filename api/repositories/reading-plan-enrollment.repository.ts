import { ObjectId } from 'mongodb';
import type { Collections } from '../mongo/useCollections';
import type { ReadingPlanEnrollmentDocument } from '../mongo/documents';
import { ReadingPlanEnrollmentInput, ReadingPlanEnrollmentRecord } from './helpers/types';

export const toReadingPlanEnrollmentRecord = (doc: ReadingPlanEnrollmentDocument): ReadingPlanEnrollmentRecord => ({
  id: doc._id.toString(),
  ownerId: doc.owner.toString(),
  planId: doc.planId,
  startDate: doc.startDate,
  active: doc.active,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// Input is validated by the route's zod schema; copy only the known fields.
export const toStoredEnrollmentFields = (input: ReadingPlanEnrollmentInput) => ({
  planId: input.planId,
  startDate: input.startDate,
  active: input.active,
});

export const createReadingPlanEnrollmentRepository = ({ readingPlanEnrollments }: Collections) => {
  return {
    async listByOwner(ownerId: string): Promise<ReadingPlanEnrollmentRecord[]> {
      const docs = await readingPlanEnrollments.find({ owner: new ObjectId(ownerId) }).sort({ createdAt: 1 }).toArray();
      return docs.map(toReadingPlanEnrollmentRecord);
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<ReadingPlanEnrollmentRecord | null> {
      const doc = await readingPlanEnrollments.findOne({ owner: new ObjectId(ownerId), _id: new ObjectId(id) });
      return doc && toReadingPlanEnrollmentRecord(doc);
    },

    async create(ownerId: string, input: ReadingPlanEnrollmentInput): Promise<ReadingPlanEnrollmentRecord> {
      const now = new Date();
      const doc: ReadingPlanEnrollmentDocument = {
        _id: new ObjectId(),
        owner: new ObjectId(ownerId),
        ...toStoredEnrollmentFields(input),
        createdAt: now,
        updatedAt: now,
      };
      await readingPlanEnrollments.insertOne(doc);
      return toReadingPlanEnrollmentRecord(doc);
    },

    async replace(ownerId: string, id: string, input: ReadingPlanEnrollmentInput): Promise<ReadingPlanEnrollmentRecord | null> {
      const doc = await readingPlanEnrollments.findOneAndUpdate(
        { owner: new ObjectId(ownerId), _id: new ObjectId(id) },
        { $set: { ...toStoredEnrollmentFields(input), updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
      return doc && toReadingPlanEnrollmentRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const result = await readingPlanEnrollments.deleteOne({ owner: new ObjectId(ownerId), _id: new ObjectId(id) });
      return result.deletedCount;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      await readingPlanEnrollments.deleteMany({ owner: new ObjectId(ownerId) });
    },
  };
};

export type ReadingPlanEnrollmentRepository = ReturnType<typeof createReadingPlanEnrollmentRepository>;
