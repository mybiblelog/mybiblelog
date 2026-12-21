import type { Repositories } from '../useRepositories';
import { createMemoryDailyReminderRepository } from './daily-reminder.repository';
import { createMemoryEmailRepository } from './email.repository';
import { createMemoryFeedbackRepository } from './feedback.repository';
import { createMemoryLogEntryRepository } from './log-entry.repository';
import { createMemoryPassageNoteRepository } from './passage-note.repository';
import { createMemoryPassageNoteTagRepository } from './passage-note-tag.repository';
import { createMemoryReadingGoalRepository } from './reading-goal.repository';
import { createMemoryReadingPlanEnrollmentRepository } from './reading-plan-enrollment.repository';
import { createMemoryUserRepository } from './user.repository';
import type { MemoryStore } from './store';

/** The `Repositories` seam backed by plain arrays instead of MongoDB (`DATA_STORE=memory`). */
export const createMemoryRepositories = (store: MemoryStore): Repositories => ({
  users: createMemoryUserRepository(store),
  logEntries: createMemoryLogEntryRepository(store),
  passageNotes: createMemoryPassageNoteRepository(store),
  passageNoteTags: createMemoryPassageNoteTagRepository(store),
  readingGoals: createMemoryReadingGoalRepository(store),
  readingPlanEnrollments: createMemoryReadingPlanEnrollmentRepository(store),
  dailyReminders: createMemoryDailyReminderRepository(store),
  feedback: createMemoryFeedbackRepository(store),
  emails: createMemoryEmailRepository(store),
});
