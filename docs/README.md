# Documentation

Reference material for developing and operating My Bible Log. See the [root README](../README.md) for the project intro and quick start.

## Web & API

- **[Web & API Development](web-api.md)** — setup, environment variables, running multiple worktrees side by side, debugging, testing, custom scripts, HTTPS on localhost, and deployment.
- **[Product Analytics](analytics.md)** — why web events go through a vendor-neutral layer, the activation funnel, and how to set up GA4 reports.
- **[Google OAuth2](oauth.md)** — configuring Google sign-in for web and mobile.
- **[Bible Integrations](bible-integrations.md)** — adding a new Bible translation or reading app.
- **[Tech Debt Register](tech-debt.md)** — workarounds waiting on upstream fixes and deferred follow-ups, with removal conditions.
- **[USFM Passages](usfm-passages.md)** — why the API speaks USFM passage references but stores integer verse IDs, and what dropping verse IDs from the contract would take.

## Internationalization

- **[Overview](i18n/overview.md)** — `$t` / `$terr` behavior and where localized strings live.
- **[Crowdin](i18n/crowdin.md)** — the translation sync workflow (CLI, `crowdin.yml`, troubleshooting).
- **[Adding a Locale](i18n/adding-a-locale.md)** — the full new-locale checklist.

## Mobile

- **[Mobile App](mobile.md)** — pointer to the co-located mobile docs under `mobile/`.

## Elsewhere in the repo

- **[Contributing](../CONTRIBUTING.md)** — contribution workflow, code style, PR process.
- **[Security Policy](../SECURITY.md)** — vulnerability reporting and deployment security practices.
- **[End-to-End Tests](../e2e/README.md)** — Playwright suite setup and the parity contract.
