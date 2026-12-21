import { z } from 'zod';
import { READING_PLANS, getReadingPlan } from '@mybiblelog/shared';
import { dateString } from '../primitives';

/** Create and update both send the full enrollment (PATCH replaces every field). */
export const readingPlanEnrollmentBodySchema = z.object({
  planId: z.string()
    .refine(id => Boolean(getReadingPlan(id)), { message: 'Unknown reading plan' })
    .describe(`A catalogue plan id: ${READING_PLANS.map(plan => plan.id).join(', ')}`),
  startDate: dateString.describe('YYYY-MM-DD date of the plan\'s day 1; moving it restarts the plan'),
  active: z.boolean().default(true).describe('Whether the plan shows on Today (default true)'),
}).describe('The full enrollment. PATCH replaces every field.');

export type ReadingPlanEnrollmentBody = z.infer<typeof readingPlanEnrollmentBodySchema>;

/** The serialized shape of an enrollment (see `toReadingPlanEnrollmentJSON`). */
export const readingPlanEnrollmentSchema = z.object({
  id: z.string(),
  planId: z.string(),
  startDate: z.string().describe('YYYY-MM-DD'),
  active: z.boolean(),
});
