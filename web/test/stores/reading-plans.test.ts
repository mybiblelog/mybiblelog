import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import * as Vue from 'vue';
import { Bible } from '@mybiblelog/shared';
import { useReadingPlansStore, type ReadingPlanEnrollment } from '~/stores/reading-plans';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useAchievementsStore, ACHIEVEMENT } from '~/stores/achievements';

const MATTHEW = 40;
const PLAN = 'sermon-on-the-mount-3';

beforeEach(() => {
  setActivePinia(createPinia());
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-03T12:00:00'));
});
afterEach(() => vi.useRealTimers());

function stubHttp(overrides: Record<string, unknown> = {}) {
  const http = {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn().mockResolvedValue({ data: 1 }),
    ...overrides,
  };
  vi.stubGlobal('useNuxtApp', () => ({
    $http: http,
    $terr: (error: unknown) => String(error),
    $i18n: { locale: Vue.ref('en'), t: (key: string) => key },
  }));
  return http;
}

const makeEnrollment = (overrides: Partial<ReadingPlanEnrollment> = {}): ReadingPlanEnrollment => ({
  id: 'p1',
  planId: PLAN,
  startDate: '2026-01-01',
  active: true,
  ...overrides,
});

const chapterEntry = (id: string, date: string, chapter: number) => ({
  id,
  date,
  startVerseId: Bible.makeVerseId(MATTHEW, chapter, 1),
  endVerseId: Bible.makeVerseId(MATTHEW, chapter, Bible.getChapterVerseCount(MATTHEW, chapter)),
});

describe('reading-plans store', () => {
  it('computes progress from log entries and skips plans no longer in the catalogue', () => {
    const store = useReadingPlansStore();
    store.enrollments = [makeEnrollment(), makeEnrollment({ id: 'gone', planId: 'retired-plan' })];
    useLogEntriesStore().logEntries = [chapterEntry('e1', '2026-01-01', 5)];

    expect(store.withProgress.map(e => e.enrollment.id)).toEqual(['p1']);
    expect(store.withProgress[0]!.progress.completedDays).toBe(1);
    expect(store.sections.current).toHaveLength(1);
    expect(store.sections.finished).toHaveLength(0);
  });

  it('enrollmentForPlan prefers the active enrollment', () => {
    const store = useReadingPlansStore();
    store.enrollments = [makeEnrollment({ id: 'old', active: false }), makeEnrollment({ id: 'new' })];
    expect(store.enrollmentForPlan(PLAN)?.id).toBe('new');
    expect(store.enrollmentForPlan('other')).toBeUndefined();
  });

  it('enrolls, restarts from today and leaves', async () => {
    const created = makeEnrollment();
    const http = stubHttp({
      post: vi.fn().mockResolvedValue({ data: created }),
      patch: vi.fn().mockResolvedValue({ data: { ...created, startDate: '2026-01-03' } }),
    });
    const store = useReadingPlansStore();

    await store.enroll(PLAN, '2026-01-01');
    expect(http.post).toHaveBeenCalledWith('/api/reading-plan-enrollments', { planId: PLAN, startDate: '2026-01-01', active: true });

    await store.restart(store.enrollments[0]!);
    expect(http.patch).toHaveBeenCalledWith('/api/reading-plan-enrollments/p1', { planId: PLAN, startDate: '2026-01-03', active: true });
    expect(store.enrollments[0]!.startDate).toBe('2026-01-03');

    await store.leave('p1');
    expect(store.enrollments).toEqual([]);
  });
});

describe('plan completion achievement', () => {
  it('shows the plan modal when a new entry finishes the last day', async () => {
    stubHttp({ post: vi.fn().mockResolvedValue({ data: chapterEntry('e3', '2026-01-03', 7) }) });
    useReadingPlansStore().enrollments = [makeEnrollment()];
    const logEntries = useLogEntriesStore();
    logEntries.logEntries = [chapterEntry('e1', '2026-01-01', 5), chapterEntry('e2', '2026-01-02', 6)];

    await logEntries.createLogEntry({
      date: '2026-01-03',
      startVerseId: Bible.makeVerseId(MATTHEW, 7, 1),
      endVerseId: Bible.makeVerseId(MATTHEW, 7, Bible.getChapterVerseCount(MATTHEW, 7)),
    });

    const achievements = useAchievementsStore();
    expect(achievements.achievementType).toBe(ACHIEVEMENT.PLAN_COMPLETE);
    expect(achievements.achievementData).toBe(PLAN);
  });
});
