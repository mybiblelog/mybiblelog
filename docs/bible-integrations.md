# Bible Integrations

How to add support for a new Bible **translation** or a new Bible **reading app / website**. Translations are configured in [`shared/bible/translations.ts`](../shared/bible/translations.ts) and apps in [`shared/bible/apps.ts`](../shared/bible/apps.ts); the web and mobile settings screens read their options from there.

## Adding support for a new Bible translation

1. Add it to the `BibleVersions` constant in [`shared/bible/translations.ts`](../shared/bible/translations.ts).
1. Add its entry to `bibleVersions` in the same file: display name, locale, HelloAO id, and each app's code for it (the comment above `bibleVersions` says where to find each provider's codes). TypeScript flags the missing entry.
1. Leave out the code for any app that doesn't offer the translation. Never use another translation's code as a stand-in. A missing code tells the settings pickers not to offer that pair. Reading links then open the translation on another site and say so. A stand-in would open the wrong translation silently.

## Adding support for a new Bible reading app or website

1. Add it to the `BibleApps` constant in [`shared/bible/apps.ts`](../shared/bible/apps.ts), and its entry to `bibleApps`. The entry holds:
   - the display name;
   - how it treats the translation (`selectable`, `fixed` to one edition, or `in-app`);
   - the platforms its links open on;
   - for a native app, the website to use where it can't open.
1. For a `selectable` app, add a code field to `BibleVersionDefinition.apps` in [`shared/bible/translations.ts`](../shared/bible/translations.ts), and a case for it in `isVersionSupportedByApp`.
1. Write a `get{NewAppName}ReadingURL` function that takes a Bible version, book index, and chapter index and returns a URL that opens that chapter, and call it from `getAppReadingUrl`.
1. If the app can't open deuterocanonical books, it falls back to Bible Gateway in `getDeuterocanonicalReadingUrl`; otherwise add a case there.
