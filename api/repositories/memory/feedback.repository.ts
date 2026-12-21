import { ObjectId } from 'mongodb';
import type { FeedbackDocument } from '../../mongo/documents';
import { NotFoundError } from '../../http/errors/http-errors';
import { toFeedbackRecord, type FeedbackRepository } from '../feedback.repository';
import { validateFeedback } from '../helpers/validators';
import type { FeedbackCreateInput, FeedbackPatch, FeedbackRecord, FeedbackStatus } from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryFeedbackRepository = ({ feedback }: MemoryStore): FeedbackRepository => {
  const newestFirst = (docs: FeedbackDocument[]) => [...docs].sort((a, b) => compareValues(b.createdAt, a.createdAt));

  return {
    async create(input: FeedbackCreateInput): Promise<FeedbackRecord> {
      validateFeedback(input);
      const now = new Date();
      const doc: FeedbackDocument = {
        _id: new ObjectId(),
        ip: input.ip,
        owner: input.ownerId ? oid(input.ownerId) : null,
        email: input.email,
        kind: input.kind,
        message: input.message,
        status: 'open',
        createdAt: now,
        updatedAt: now,
      };
      feedback.push(doc);
      return toFeedbackRecord(doc);
    },

    async listPaginated({ offset, limit, status }: { offset: number; limit: number; status?: FeedbackStatus }): Promise<{ results: FeedbackRecord[]; total: number }> {
      const matching = feedback.filter((doc) => status === undefined || doc.status === status);
      return {
        results: newestFirst(matching).slice(offset, offset + limit).map(toFeedbackRecord),
        total: matching.length,
      };
    },

    async countByOwner(ownerId: string): Promise<number> {
      const owner = oid(ownerId);
      return feedback.filter((doc) => sameId(doc.owner, owner)).length;
    },

    async findMostRecentCreatedAt(): Promise<Date | null> {
      return newestFirst(feedback)[0]?.createdAt ?? null;
    },

    async update(id: string, patch: FeedbackPatch): Promise<FeedbackRecord> {
      const _id = oid(id);
      const doc = feedback.find((item) => sameId(item._id, _id));
      if (!doc) {
        throw new NotFoundError();
      }
      doc.status = patch.status;
      doc.updatedAt = new Date();
      return toFeedbackRecord(doc);
    },

    async deleteById(id: string): Promise<boolean> {
      const _id = oid(id);
      return removeWhere(feedback, (doc) => sameId(doc._id, _id)) > 0;
    },
  };
};
