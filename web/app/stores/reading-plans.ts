import { defineStore } from 'pinia';
import dayjs from 'dayjs';
import {
  computePlanProgress,
  getReadingPlan,
  type ReadingPlanDefinition,
  type ReadingPlanEnrollment,
  type ReadingPlanProgress,
} from '@mybiblelog/shared';
import { useLogEntriesStore } from '~/stores/log-entries';

export type { ReadingPlanDefinition, ReadingPlanEnrollment, ReadingPlanProgress };

export type ReadingPlanEnrollmentInput = Omit<ReadingPlanEnrollment, 'id'>;

export type EnrollmentWithProgress = {
  enrollment: ReadingPlanEnrollment;
  plan: ReadingPlanDefinition;
  progress: ReadingPlanProgress;
};

const today = (): string => dayjs().format('YYYY-MM-DD');

export const useReadingPlansStore = defineStore('reading-plans', {
  state: () => ({
    enrollments: [] as ReadingPlanEnrollment[],
    isLoaded: false,
  }),

  getters: {
    /**
     * Every enrollment whose plan is still in the catalogue, with progress.
     * Progress counts every log entry (not `currentLogEntries`): an
     * enrollment's start date bounds its reading.
     */
    withProgress(state): EnrollmentWithProgress[] {
      const logEntries = useLogEntriesStore().logEntries;
      const date = today();
      return state.enrollments.flatMap((enrollment) => {
        const plan = getReadingPlan(enrollment.planId);
        return plan ? [{ enrollment, plan, progress: computePlanProgress(plan, enrollment, logEntries, date) }] : [];
      });
    },

    /** Active and unfinished, for "My Reading"; finished ones sort newest first. */
    sections(): { current: EnrollmentWithProgress[]; finished: EnrollmentWithProgress[] } {
      const current = this.withProgress.filter(e => e.enrollment.active && !e.progress.isComplete);
      const finished = this.withProgress
        .filter(e => e.progress.isComplete)
        .sort((a, b) => b.progress.completedDate!.localeCompare(a.progress.completedDate!));
      return { current, finished };
    },

    /** The enrollment a plan page shows: the active one, else the most recent. */
    enrollmentForPlan(state) {
      return (planId: string): ReadingPlanEnrollment | undefined => {
        const forPlan = state.enrollments.filter(e => e.planId === planId);
        return forPlan.find(e => e.active) ?? forPlan[forPlan.length - 1];
      };
    },
  },

  actions: {
    async loadEnrollments({ force = false }: { force?: boolean } = {}): Promise<void> {
      if (this.isLoaded && !force) { return; }
      const http = useHttp();
      const { data } = await http.get<ReadingPlanEnrollment[]>('/api/reading-plan-enrollments');
      this.enrollments = data;
      this.isLoaded = true;
    },

    async enroll(planId: string, startDate: string): Promise<ReadingPlanEnrollment> {
      const http = useHttp();
      const { data } = await http.post<ReadingPlanEnrollment>('/api/reading-plan-enrollments', {
        planId,
        startDate,
        active: true,
      });
      this.enrollments.push(data);
      return data;
    },

    async updateEnrollment(id: string, input: ReadingPlanEnrollmentInput): Promise<ReadingPlanEnrollment> {
      const http = useHttp();
      const { data } = await http.patch<ReadingPlanEnrollment>(`/api/reading-plan-enrollments/${id}`, input);
      const index = this.enrollments.findIndex(e => e.id === id);
      if (index === -1) { this.enrollments.push(data); }
      else { this.enrollments.splice(index, 1, data); }
      return data;
    },

    /** Moving the start date restarts the plan: reading before it no longer counts. */
    restart(enrollment: ReadingPlanEnrollment, startDate = today()): Promise<ReadingPlanEnrollment> {
      const { id: _id, ...input } = enrollment;
      return this.updateEnrollment(enrollment.id, { ...input, startDate, active: true });
    },

    async leave(id: string): Promise<boolean> {
      const http = useHttp();
      const { data } = await http.delete<number>(`/api/reading-plan-enrollments/${id}`);
      if (!data) { return false; }
      this.enrollments = this.enrollments.filter(e => e.id !== id);
      return true;
    },
  },
});
