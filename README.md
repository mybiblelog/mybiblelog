# My Bible Log

My Bible Log is a free, open source web app for tracking personal Bible reading.

This is the code that runs the live [mybiblelog.com](https://www.mybiblelog.com/) web app.

## Quick start

Run the web app locally with an in-memory data store, no database needed.

### 1. Install

```bash
# use the Node version specified in package.json under "engines"
nvm install 26.15.1

npm install

# both /web and /api read the .env in this root directory
cp .env.example .env
```

### 2. Start the dev servers

```bash
# API at localhost:8080
DATA_STORE=memory npm run dev:api

# in a second terminal: web app at localhost:3000, proxies /api/* to the API
npm run dev:web
```

### 3. Create a user

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "password", "locale": "en"}'
```

Log in at [localhost:3000/login](http://localhost:3000/login) with that email and password. You can also sign up in the browser; the `.env.example` defaults don't require email verification.

In-memory data is lost whenever the API restarts, including the automatic restart after editing API or shared code. To keep data, [set up MongoDB](docs/web-api.md#getting-started).

See [Web & API Development](docs/web-api.md) for the full setup, environment variables, debugging, testing, and deployment details.

## Documentation

Full documentation lives in [`docs/`](docs/README.md):

- **[Web & API Development](docs/web-api.md)** — setup, environment variables, debugging, testing, scripts, deployment
- **[Google OAuth2](docs/oauth.md)** — Google sign-in for web and mobile
- **[Internationalization](docs/i18n/overview.md)** — i18n behavior, [Crowdin workflow](docs/i18n/crowdin.md), and [adding a locale](docs/i18n/adding-a-locale.md)
- **[Bible Integrations](docs/bible-integrations.md)** — adding a Bible translation or reading app
- **[Mobile App](docs/mobile.md)** — Expo / React Native app (docs under [`mobile/`](mobile/README.md))

See also [Contributing](CONTRIBUTING.md), the [Security Policy](SECURITY.md), and the [end-to-end test suite](e2e/README.md).
