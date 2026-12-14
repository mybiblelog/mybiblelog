import { ObjectId } from 'mongodb';
import type {
  DailyReminderDocument,
  EmailDocument,
  FeedbackDocument,
  LogEntryDocument,
  PassageNoteDocument,
  PassageNoteTagDocument,
  ReadingGoalDocument,
  ReadingPlanEnrollmentDocument,
  UserDocument,
} from '../../mongo/documents';

/**
 * Backing store for the in-memory repositories: one plain array per collection,
 * holding the same document shapes the Mongo repositories persist. Ids stay
 * real ObjectIds so the wire format and id validation match the Mongo backend.
 */
export interface MemoryStore {
  users: UserDocument[];
  emails: EmailDocument[];
  logEntries: LogEntryDocument[];
  passageNotes: PassageNoteDocument[];
  passageNoteTags: PassageNoteTagDocument[];
  readingGoals: ReadingGoalDocument[];
  readingPlanEnrollments: ReadingPlanEnrollmentDocument[];
  dailyReminders: DailyReminderDocument[];
  feedback: FeedbackDocument[];
}

export type MemoryCollectionName = keyof MemoryStore;

const createMemoryStore = (): MemoryStore => ({
  users: [],
  emails: [],
  logEntries: [],
  passageNotes: [],
  passageNoteTags: [],
  readingGoals: [],
  readingPlanEnrollments: [],
  dailyReminders: [],
  feedback: [],
});

let store: MemoryStore | null = null;

/** The process-wide store shared by every `useRepositories()` call in memory mode. */
export const getMemoryStore = (): MemoryStore => {
  store ??= createMemoryStore();
  return store;
};

/** Empties every collection. Used by tests. */
export const resetMemoryStore = (): void => {
  const current = getMemoryStore();
  for (const name of Object.keys(current) as MemoryCollectionName[]) {
    current[name].length = 0;
  }
};

/** Parses an id string; throws on malformed ids exactly as the Mongo repositories do. */
export const oid = (id: string): ObjectId => new ObjectId(id);

/** True when the document's ObjectId equals the given one. */
export const sameId = (a: ObjectId | null | undefined, b: ObjectId): boolean => Boolean(a && a.equals(b));

/** Removes every element matching the predicate in place; returns how many were removed. */
export const removeWhere = <T>(items: T[], predicate: (item: T) => boolean): number => {
  let removed = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    if (predicate(items[i]!)) {
      items.splice(i, 1);
      removed++;
    }
  }
  return removed;
};

/** Ascending/descending comparator for Dates, numbers and strings (Mongo-like ordering). */
export const compareValues = (a: Date | number | string, b: Date | number | string): number => {
  const av = a instanceof Date ? a.getTime() : a;
  const bv = b instanceof Date ? b.getTime() : b;
  if (av < bv) return -1;
  if (av > bv) return 1;
  return 0;
};
