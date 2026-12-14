# Product Analytics (Web)

## Why it is built this way

- **Vendor-neutral event layer.** Pages and stores call `useAnalytics().track(...)`, never `gtag` directly. Each provider is a *sink*. GA4 is the only sink today; adding Amplitude later means writing one sink (plus its runtime config key and CSP hosts in `web/server/utils/security-headers.ts`) without touching any call site.
- **Typed event catalog.** Every event and its properties are declared in `web/app/analytics/events.ts`. A misspelled event name or property fails type-checking instead of silently splitting a report in two.
- **Web only.** Mobile sends no analytics events. Collecting usage data in the app would have to be declared in the Play Store data safety form and the App Store privacy label, and guest users never talk to the server at all. For mobile, use the stores' own reports (Play Console: installs, retained installers, DAU/MAU; App Store Connect: App Analytics) and the server-side admin reports for signed-in users.
- **No personal data in events.** No email, no note text, nothing the user typed. Properties are enums, counts and booleans.
- **Off when unconfigured.** With no `GA_MEASUREMENT_ID`, no GA sink is created and the CSP is unchanged. In `nuxt dev` a console sink logs each event (`[analytics] ...` in the browser console) so instrumentation can be checked locally.

## The activation funnel the events support

| Step | Event |
| --- | --- |
| Signed up | `register_completed` (`method`: `password` / `google`) |
| Verified email (password signups) | `email_verified` (`via`: `link` / `code`) |
| Finished setup wizard | `onboarding_step_viewed` (per step), `onboarding_completed` |
| Logged first reading | `log_entry_created` with `is_first = true` |
| Came back | `log_entry_created` on a later day |

Supporting events: `register_submitted`, `register_failed`, `verification_code_resent`, `log_entry_deleted`, `passage_note_created`, `open_in_bible_clicked`, `mobile_app_link_clicked`.

User properties set on every session: `logged_in`, `locale`.

## GA4 setup (one time)

Use the GA4 property behind `GA_MEASUREMENT_ID`.

1. **Register custom dimensions.** GA4 drops event properties from reports unless they are registered. Go to *Admin → Data display → Custom definitions → Create custom dimension*, and add:
   - Event-scoped: `method`, `via`, `step_name`, `is_first`, `bible_app`, `store`, `placement`, `verification_required`, `has_tags`
   - User-scoped: `locale`, `logged_in`
   - Custom metrics (event-scoped, unit "Standard"): `verse_count`, `step`, `passage_count`

   Dimensions only collect data from the moment they are created, so do this right after deploying.
2. **Mark key events.** Go to *Admin → Data display → Events*, wait for the events to show up (up to 24 hours after the first event arrives), then mark `register_completed`, `email_verified`, `onboarding_completed` and `log_entry_created` as key events.
3. **Check events live.** In Chrome, install the "Google Analytics Debugger" extension, turn it on, click through the site, and watch *Admin → Data display → DebugView*.

## Reports to build in GA4

All of these live under *Explore*.

### Signup → first reading funnel

1. *Explore → Funnel exploration*.
2. Steps:
   1. `register_completed`
   2. `onboarding_step_viewed`
   3. `onboarding_completed`
   4. `log_entry_created` where `is_first` = `true`
3. Leave **Make open funnel** off (users must enter at step 1) and set *Breakdown* to `method`. Password signups also need `email_verified` before onboarding; add a second funnel with that as step 2, filtered to `method = password`.
4. The step with the biggest drop is where to focus first.

For the setup wizard alone, build a funnel of `onboarding_step_viewed` filtered by `step_name` = `welcome`, `canon`, `daily_goal`, `bible_version`, then `onboarding_completed`.

### Weekly retention

1. *Explore → Cohort exploration*.
2. Cohort inclusion: `register_completed`. Return criterion: `log_entry_created`. Granularity: weekly.

GA4 only sees web sessions where analytics wasn't blocked, and only from the day this shipped. The server has the complete record (all platforms, all history); a cohort report built from that is the next planned admin report.

### Feature use

*Explore → Free form* with event name as rows and `logged_in` or `locale` as columns works for questions like "how many users open a passage in their Bible app" or "how often does the mobile app banner get clicked".

## Adding an event

1. Add it to `AnalyticsEvents` in `web/app/analytics/events.ts`, following the rules in the comment there.
2. Call `useAnalytics().track('your_event', { ... })` at the point the action has *succeeded* (after the API call resolves), so failed attempts don't count.
3. If it has a new property you want in reports, register it as a custom dimension in GA4 (step 1 above).
