import type { LocaleCode } from '@mybiblelog/shared';

// Keep in sync with api/http/helpers/i18n-errors.js
export type Translation = {
  my_bible_log: string;
  api_error: {
    unknown_error: string;
    validation_error: string;
    required: string;
    not_valid: string;
    unique: string;
    min_length: string;
    max_length: string;
    review: string;
    not_found: string;
    invalid_login: string;
    verify_email: string;
    new_email_required: string;
    new_email_invalid: string;
    new_email_unchanged: string;
    email_in_use: string;
    password_incorrect: string;
    account_not_found: string;
    password_reset_link_expired: string;
    too_many_requests: string;
    invalid_request: string;
    email_not_verified: string;
    verification_code_expired: string;
    tag_in_use: string;
    passage_conflict: string;
  };
  reading_suggestion: {
    new_testament: string;
    old_testament: string;
    wisdom: string;
    date_you_read_passage: string;
  };
  bible_tracker: string;
  /** Catalogue plan copy, keyed by plan id with `-` → `_` (see `planMessageKey`). */
  reading_plan: Record<
    'sermon_on_the_mount_3' | 'psalms_of_comfort_7' | 'mark_16' | 'gospels_30' | 'new_testament_90' | 'bible_in_a_year_365',
    { title: string; description: string }
  >;
};

export type Locales = Record<LocaleCode, Translation>;
