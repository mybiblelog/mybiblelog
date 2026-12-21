import crypto from 'node:crypto';
import { ObjectId } from 'mongodb';
import type { DailyReminderDocument } from '../../mongo/documents';
import {
  assertValidSchedule,
  recomputeNextOccurrence,
  toDailyReminderRecord,
  type DailyReminderRepository,
} from '../daily-reminder.repository';
import type { DailyReminderPatch, DailyReminderRecord } from '../helpers/types';
import { oid, removeWhere, sameId, type MemoryStore } from './store';

export const createMemoryDailyReminderRepository = ({ dailyReminders }: MemoryStore): DailyReminderRepository => {
  const touch = (reminder: DailyReminderDocument): void => {
    reminder.updatedAt = new Date();
  };

  const findById = (id: string) => {
    const _id = oid(id);
    return dailyReminders.find((doc) => sameId(doc._id, _id));
  };

  const getOrCreateDocForOwner = (ownerId: string): DailyReminderDocument => {
    const owner = oid(ownerId);
    const existing = dailyReminders.find((doc) => sameId(doc.owner, owner));
    if (existing) {
      return existing;
    }
    const now = new Date();
    const reminder: DailyReminderDocument = {
      _id: new ObjectId(),
      owner,
      hour: 12,
      minute: 0,
      timezoneOffset: 0,
      active: false,
      publicToken: crypto.randomBytes(16).toString('base64url'),
      emailsSentSinceLastEngagement: 0,
      nextOccurrence: now.getTime(),
      createdAt: now,
      updatedAt: now,
    };
    recomputeNextOccurrence(reminder);
    dailyReminders.push(reminder);
    return reminder;
  };

  return {
    async getOrCreateForOwner(ownerId: string): Promise<DailyReminderRecord> {
      return toDailyReminderRecord(getOrCreateDocForOwner(ownerId));
    },

    async updateForOwner(ownerId: string, patch: DailyReminderPatch): Promise<DailyReminderRecord> {
      const reminder = getOrCreateDocForOwner(ownerId);
      // Validate against a draft so a rejected patch leaves the stored document untouched.
      const draft = { ...reminder };
      if (typeof patch.hour !== 'undefined') { draft.hour = patch.hour; }
      if (typeof patch.minute !== 'undefined') { draft.minute = patch.minute; }
      if (typeof patch.timezoneOffset !== 'undefined') { draft.timezoneOffset = patch.timezoneOffset; }
      if (typeof patch.active !== 'undefined') { draft.active = patch.active; }
      if (!reminder.active && draft.active) {
        draft.publicToken = crypto.randomBytes(16).toString('base64url');
        draft.emailsSentSinceLastEngagement = 0;
      }
      assertValidSchedule(draft);
      recomputeNextOccurrence(draft);
      Object.assign(reminder, draft);
      touch(reminder);
      return toDailyReminderRecord(reminder);
    },

    async recordEngagement(publicToken: string): Promise<void> {
      const reminder = dailyReminders.find((doc) => doc.publicToken === publicToken);
      if (reminder) {
        reminder.emailsSentSinceLastEngagement = 0;
        recomputeNextOccurrence(reminder);
        touch(reminder);
      }
    },

    async deactivateByPublicToken(publicToken: string): Promise<DailyReminderRecord | null> {
      const reminder = dailyReminders.find((doc) => doc.publicToken === publicToken);
      if (!reminder) {
        return null;
      }
      reminder.active = false;
      recomputeNextOccurrence(reminder);
      touch(reminder);
      return toDailyReminderRecord(reminder);
    },

    async deleteAllByOwner(ownerId: string): Promise<void> {
      const owner = oid(ownerId);
      removeWhere(dailyReminders, (doc) => sameId(doc.owner, owner));
    },

    async findDue(utcNowMs: number): Promise<DailyReminderRecord[]> {
      return dailyReminders
        .filter((doc) => doc.active && doc.nextOccurrence <= utcNowMs)
        .map(toDailyReminderRecord);
    },

    async deactivate(id: string): Promise<void> {
      const reminder = findById(id);
      if (reminder) {
        reminder.active = false;
        recomputeNextOccurrence(reminder);
        touch(reminder);
      }
    },

    async skipOccurrence(id: string): Promise<void> {
      const reminder = findById(id);
      if (reminder) {
        recomputeNextOccurrence(reminder);
        touch(reminder);
      }
    },

    async advanceSchedule(id: string): Promise<void> {
      const reminder = findById(id);
      if (reminder) {
        reminder.emailsSentSinceLastEngagement += 1;
        recomputeNextOccurrence(reminder);
        touch(reminder);
      }
    },
  };
};
