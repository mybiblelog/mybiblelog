/**
 * The product-analytics event catalog: every event the web app may send, with
 * the shape of its properties. `track()` is typed against this map, so an
 * unknown event name or a wrong property is a type error rather than a silently
 * broken report.
 *
 * Rules for events (they must work for GA4 now and Amplitude later):
 * - snake_case names, at most 40 characters (GA4 limit).
 * - At most 25 properties; values are strings, numbers or booleans.
 * - Never personal data (email, note content, free text the user typed).
 */
export type AnalyticsEvents = {
  // Sent by plugins/analytics.client.ts on every route change.
  page_view: { page_path: string; page_title: string };

  // Signup / verification
  register_submitted: { method: 'password' };
  register_failed: { method: 'password' };
  register_completed: { method: 'password' | 'google'; verification_required: boolean };
  email_verified: { via: 'link' | 'code' };
  verification_code_resent: Record<string, never>;

  // Onboarding (/start wizard)
  onboarding_step_viewed: { step: number; step_name: OnboardingStepName };
  onboarding_completed: Record<string, never>;

  // Core value
  log_entry_created: { verse_count: number; is_first: boolean };
  log_entry_deleted: Record<string, never>;
  passage_note_created: { has_tags: boolean; passage_count: number };
  open_in_bible_clicked: { bible_app: string };

  // Path to the mobile app (where reminders are moving)
  mobile_app_link_clicked: { store: 'google_play' | 'app_store'; placement: string };
};

export type OnboardingStepName = 'welcome' | 'canon' | 'daily_goal' | 'bible_version';

export type AnalyticsEventName = keyof AnalyticsEvents;

/** Properties attached to the user rather than to each event. */
export type AnalyticsUserProperties = {
  locale?: string;
  logged_in?: boolean;
};
