import { toReadingPlanEnrollmentJSON } from '../../repositories/helpers/serializers';
import { NotFoundError } from '../errors/http-errors';
import { validate } from '../../validation/validate';
import { objectIdParam } from '../../validation/primitives';
import { readingPlanEnrollmentBodySchema } from '../../validation/schemas/reading-plan-enrollment';
import { type RouteHandler } from '../types';

/**
 * Framework-agnostic reading plan enrollment handlers. Progress and completion are not
 * stored; clients derive them from log entries (see `shared/reading-plans`).
 */

// GET /reading-plan-enrollments - List all enrollments for the current user
export const listReadingPlanEnrollments: RouteHandler = async (req, deps) => {
  const currentUser = await deps.authenticate(req);
  const enrollments = await deps.repositories.readingPlanEnrollments.listByOwner(currentUser.id);
  return { status: 200, body: { data: enrollments.map(toReadingPlanEnrollmentJSON) } };
};

// GET /reading-plan-enrollments/:id - Get a specific enrollment by ID
export const getReadingPlanEnrollment: RouteHandler = async (req, deps) => {
  const { params } = validate(req, { params: objectIdParam });
  const currentUser = await deps.authenticate(req);

  const enrollment = await deps.repositories.readingPlanEnrollments.findByIdForOwner(currentUser.id, params.id);
  if (!enrollment) {
    throw new NotFoundError();
  }
  return { status: 200, body: { data: toReadingPlanEnrollmentJSON(enrollment) } };
};

// POST /reading-plan-enrollments - Create a new enrollment
export const createReadingPlanEnrollment: RouteHandler = async (req, deps) => {
  const { body } = validate(req, { body: readingPlanEnrollmentBodySchema });
  const currentUser = await deps.authenticate(req);

  const enrollment = await deps.repositories.readingPlanEnrollments.create(currentUser.id, body);
  return { status: 200, body: { data: toReadingPlanEnrollmentJSON(enrollment) } };
};

// PATCH /reading-plan-enrollments/:id - Replace an enrollment (the body is the full enrollment)
export const updateReadingPlanEnrollment: RouteHandler = async (req, deps) => {
  const { params, body } = validate(req, { params: objectIdParam, body: readingPlanEnrollmentBodySchema });
  const currentUser = await deps.authenticate(req);

  const enrollment = await deps.repositories.readingPlanEnrollments.replace(currentUser.id, params.id, body);
  if (!enrollment) {
    throw new NotFoundError();
  }
  return { status: 200, body: { data: toReadingPlanEnrollmentJSON(enrollment) } };
};

// DELETE /reading-plan-enrollments/:id - Delete an enrollment
export const deleteReadingPlanEnrollment: RouteHandler = async (req, deps) => {
  const { params } = validate(req, { params: objectIdParam });
  const currentUser = await deps.authenticate(req);

  const deletedCount = await deps.repositories.readingPlanEnrollments.deleteByIdForOwner(currentUser.id, params.id);
  if (deletedCount === 0) {
    throw new NotFoundError();
  }
  return { status: 200, body: { data: deletedCount } };
};
