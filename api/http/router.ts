import { Hono } from 'hono';

import { registerRoutes } from './adapters/hono';
import { authRoutes } from './routes/auth';
import { logEntryRoutes } from './routes/log-entries';
import { passageNoteRoutes } from './routes/passage-notes';
import { passageNoteTagRoutes } from './routes/passage-note-tags';
import { readingGoalRoutes } from './routes/reading-goals';
import { readingPlanEnrollmentRoutes } from './routes/reading-plan-enrollments';
import { settingsRoutes } from './routes/settings';
import { reminderRoutes } from './routes/reminders';
import { feedbackRoutes } from './routes/feedback';
import { adminRoutes } from './routes/admin';
import { scriptureRoutes } from './routes/scripture';
import { sitemapRoutes } from './routes/sitemap';
import { mobileAppRoutes } from './routes/mobile-app';
import { testEmailRoutes } from './routes/test-emails';
import { testMakeAdminRoutes } from './routes/test-make-admin';
import { isTestAdminSeamEnabled } from './helpers/test-admin-seam';

/**
 * Hono wiring for the API. The handlers are framework-agnostic
 * (`api/http/handlers/`) and each route table carries its own OpenAPI docs
 * (`api/http/routes/`). This file only registers those tables onto Hono;
 * auth, validation, rate limiting, cookies and redirects are expressed by the
 * handlers/dependencies, not here. Registration order is route-matching order.
 */
const apiRouter = new Hono();

registerRoutes(apiRouter, [
  ...authRoutes,
  ...logEntryRoutes,
  ...passageNoteRoutes,
  ...passageNoteTagRoutes,
  ...readingGoalRoutes,
  ...readingPlanEnrollmentRoutes,
  ...settingsRoutes,
  ...reminderRoutes,
  ...feedbackRoutes,
  ...adminRoutes,
  ...scriptureRoutes,
  ...sitemapRoutes,
  ...mobileAppRoutes,
  // Test-only seam; the handler returns 404 in production / without the bypass header.
  ...testEmailRoutes,
  // Test-only seam that grants admin; absent unless development + in-memory store.
  ...(isTestAdminSeamEnabled() ? testMakeAdminRoutes : []),
]);

export default apiRouter;
