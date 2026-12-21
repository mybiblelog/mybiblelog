import { z } from 'zod';
import { type RouteDefinition } from '../types';
import { objectIdParam } from '../../validation/primitives';
import { readingPlanEnrollmentBodySchema, readingPlanEnrollmentSchema } from '../../validation/schemas/reading-plan-enrollment';
import {
  listReadingPlanEnrollments,
  getReadingPlanEnrollment,
  createReadingPlanEnrollment,
  updateReadingPlanEnrollment,
  deleteReadingPlanEnrollment,
} from '../handlers/reading-plan-enrollments';

/**
 * Framework-neutral route table for reading plan enrollments. All routes require an
 * authenticated user (401 otherwise). See `api/http/openapi/generate.ts`.
 */
const tags = ['ReadingPlanEnrollments'];

export const readingPlanEnrollmentRoutes: RouteDefinition[] = [
  {
    method: 'GET',
    path: '/reading-plan-enrollments',
    handler: listReadingPlanEnrollments,
    docs: {
      summary: 'Get all reading plan enrollments for the current user',
      tags,
      response: { description: 'List of reading plan enrollments', schema: z.array(readingPlanEnrollmentSchema) },
      errors: [401],
    },
  },
  {
    method: 'GET',
    path: '/reading-plan-enrollments/:id',
    handler: getReadingPlanEnrollment,
    docs: {
      summary: 'Get a specific reading plan enrollment by ID',
      tags,
      request: { params: objectIdParam },
      response: { description: 'The reading plan enrollment', schema: readingPlanEnrollmentSchema },
      errors: [400, 401, 404],
    },
  },
  {
    method: 'POST',
    path: '/reading-plan-enrollments',
    handler: createReadingPlanEnrollment,
    docs: {
      summary: 'Create a new reading plan enrollment',
      tags,
      request: { body: readingPlanEnrollmentBodySchema },
      response: { description: 'The created reading plan enrollment', schema: readingPlanEnrollmentSchema },
      errors: [400, 401],
    },
  },
  {
    method: 'PATCH',
    path: '/reading-plan-enrollments/:id',
    handler: updateReadingPlanEnrollment,
    docs: {
      summary: 'Update a reading plan enrollment (full replacement)',
      tags,
      request: { params: objectIdParam, body: readingPlanEnrollmentBodySchema },
      response: { description: 'The updated reading plan enrollment', schema: readingPlanEnrollmentSchema },
      errors: [400, 401, 404],
    },
  },
  {
    method: 'DELETE',
    path: '/reading-plan-enrollments/:id',
    handler: deleteReadingPlanEnrollment,
    docs: {
      summary: 'Delete a reading plan enrollment',
      tags,
      request: { params: objectIdParam },
      response: { description: 'Number of deleted enrollments (1)', schema: z.number() },
      errors: [400, 401, 404],
    },
  },
];
