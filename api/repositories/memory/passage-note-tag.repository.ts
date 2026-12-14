import { ObjectId } from 'mongodb';
import type { PassageNoteTagDocument } from '../../mongo/documents';
import { isValidObjectId } from '../helpers/ids';
import { toPassageNoteTagRecord, type PassageNoteTagRepository } from '../passage-note-tag.repository';
import {
  normalizeTagDescription as normalizeDescription,
  normalizeTagLabel as normalizeLabel,
  tagLabelInUseError as labelInUseError,
  validateTagColor as validateColor,
} from '../helpers/validators';
import type { PassageNoteTagInput, PassageNoteTagRecord } from '../helpers/types';
import { oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryPassageNoteTagRepository = ({ passageNoteTags }: MemoryStore): PassageNoteTagRepository => {
  const findForOwner = (ownerId: string, id: string): PassageNoteTagDocument | undefined => {
    const owner = oid(ownerId);
    const _id = oid(id);
    return passageNoteTags.find((doc) => sameId(doc.owner, owner) && sameId(doc._id, _id));
  };

  // Stands in for the unique { owner, label } index.
  const labelTaken = (owner: ObjectId, label: string, exceptId?: ObjectId): boolean =>
    passageNoteTags.some((doc) => sameId(doc.owner, owner) && doc.label === label && !(exceptId && sameId(doc._id, exceptId)));

  return {
    async listByOwner(ownerId: string): Promise<PassageNoteTagRecord[]> {
      const owner = oid(ownerId);
      return passageNoteTags.filter((doc) => sameId(doc.owner, owner)).map(toPassageNoteTagRecord);
    },

    async findByIdForOwner(ownerId: string, id: string): Promise<PassageNoteTagRecord | null> {
      const doc = findForOwner(ownerId, id);
      return doc ? toPassageNoteTagRecord(doc) : null;
    },

    async create(ownerId: string, input: PassageNoteTagInput): Promise<PassageNoteTagRecord> {
      const owner = oid(ownerId);
      const label = normalizeLabel(input.label ?? '');
      validateColor(input.color ?? '');
      const description = normalizeDescription(input.description ?? '');
      if (labelTaken(owner, label)) {
        throw labelInUseError();
      }
      const now = new Date();
      const doc: PassageNoteTagDocument = {
        _id: new ObjectId(),
        owner,
        label,
        color: input.color as string,
        description,
        createdAt: now,
        updatedAt: now,
      };
      passageNoteTags.push(doc);
      return toPassageNoteTagRecord(doc);
    },

    async update(ownerId: string, id: string, patch: PassageNoteTagInput): Promise<PassageNoteTagRecord | null> {
      const doc = findForOwner(ownerId, id);
      if (!doc) {
        return null;
      }
      const draft = { ...doc };
      if (patch.label) {
        draft.label = normalizeLabel(patch.label);
        if (draft.label !== doc.label && labelTaken(doc.owner, draft.label, doc._id)) {
          throw labelInUseError();
        }
      }
      if (patch.color) { validateColor(patch.color); draft.color = patch.color; }
      if (patch.description) { draft.description = normalizeDescription(patch.description); }
      Object.assign(doc, draft, { updatedAt: new Date() });
      return toPassageNoteTagRecord(doc);
    },

    async deleteByIdForOwner(ownerId: string, id: string): Promise<number> {
      const doc = findForOwner(ownerId, id);
      return doc ? removeWhere(passageNoteTags, (item) => item === doc) : 0;
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(passageNoteTags, (doc) => sameId(doc.owner, owner));
    },

    async ownsAll(ownerId: string, tagIds: string[]): Promise<boolean> {
      for (const tagId of tagIds) {
        if (!isValidObjectId(tagId) || !findForOwner(ownerId, tagId)) {
          return false;
        }
      }
      return true;
    },
  };
};
