# In-app scripture reader (proposal)

Status: **proposal, not built.** Clickable prototypes of every option, at phone and desktop sizes, exist as a separate design canvas. This doc records the options, the recommendation, and the decisions an implementation has to make.

## Goals

1. Read a chapter in the app, select verses, take notes while reading, and see existing notes on the passage they cover.
2. Read the passages linked to a note without leaving the app.

Today every "Open in Bible" action hands off to an external app or site (`shared/bible/apps.ts`). The reader adds an in-app path. It does not replace the hand-off, which stays the only way to read licensed translations.

## Options

**Reading a chapter (A)**

- **A1 Inline markers.** Continuous paragraphs. A small badge marks where a note's passage starts, and tapping it opens the note in a bottom sheet (phone) or popover (desktop). Selecting verses brings up a floating bar: *Add note · Mark read*. Reading stays primary.
- **A2 Notes alongside.** The chapter's notes are listed in passage order in a drawer (phone) or side rail (desktop). Selecting verses opens the composer in that drawer, so the text stays visible while writing, and tapping more verses changes the range as you go.
- **A3 Inline expand.** Verses are separate rows, and verses with notes are tinted. Tapping a verse opens a tray under it with its notes, *Add note* and *Mark read*. The simplest model, but it moves the text and breaks paragraph flow.

**Reading a note's passages (B)**

- **B1 Focused reader.** The A reader, scoped to the note's passage: verses outside it fold behind "Show verses 1–13", the note is pinned, and ‹ › steps through multi-passage notes.
- **B2 Passage sheet.** A sheet (phone) or dialog (desktop) over the current screen with the note and then each passage's text stacked, each with *Mark as read* and *Open in reader*.

**Recommendation: A1 + B2.** A1 keeps the reading surface uncluttered and scales to chapters with many notes. A2's drawer composer is worth borrowing for phones if writing while reading turns out to be the main use. B2 keeps the user where they were (Notes, Today), which suits a quick look, and its *Open in reader* link covers the cases B1 serves. Every option needs the same groundwork below, so the choice changes the UI only.

## Decisions

### The server tells the client when the version is substituted

HelloAO has no text for most licensed translations (NIV, ESV, NASB, NKJV, NLT…), so `getHelloaoTranslationId` falls back to BSB, or to the closest public-domain text for other locales. The reader must say so ("Your NIV isn't available in the app. Showing BSB", with a link to the user's Bible app). Clients should not re-derive that from `bibleVersions`, because the deuterocanonical override (`HELLOAO_DEUTEROCANONICAL_TRANSLATION_ID`) also depends on the book. Instead, `ScripturePassageChunk.translation` gains the served abbreviation and a substitution flag, set in `getPassageChunk`. The route's OpenAPI response schema is `z.unknown()` today and should get a real schema in the same change.

### One shared client binding, USFM on the wire

`fetchScripturePassage(http, { passage, bibleVersion })` lives in `shared/bible/` next to the types, like every other endpoint in `shared/<resource>/api.ts`, and web and mobile only bind it. It sends `passage` as USFM (`JHN.3`, `NUM.21.8-9`), so this new client code doesn't add to `usfm-client-migration`. Multi-chapter passages follow the `next` cursor.

### Notes in the reader come from the existing list endpoint

A chapter's notes are `GET /passage-notes` with the chapter as an inclusive passage filter, sorted by passage (`defaultPassageNotesSort(true)`). No new endpoint is needed. The page size is capped at 50 (`MAX_PAGE_SIZE` in the handler), so the reader must page through a chapter with more notes than that.

The mapping from notes to verses (which verses carry a marker or tint) and from tapped verses to a range are pure functions in `shared/bible/`, so web and mobile select and mark verses the same way and share one set of unit tests. The note composer reuses the existing editors (mobile `NoteEditorModal`, web `PassageNoteEditorModal`), prefilled with the selected range, rather than adding a third editor.

### "Mark as read" goes through the normal log-entry path

The end-of-chapter button logs the chapter. With verses selected, it logs just those verses. It calls the same create action as the rest of the app, so on mobile it goes through the offline mutation queue and shows up in progress, streaks and achievements exactly as a manual entry would.

### Chapter text is online-only at first

The API caches chapters in memory, but the clients don't. Offline reading on mobile means an AsyncStorage cache keyed by translation and chapter, added through a schema-version migration per `mobile/docs/offline-storage.md`. It is deferred until the reader ships and usage justifies it. If it's deferred past the first release, add it to the tech debt register.

## Open questions

- Does "Open in Bible" stay in the chapter menu next to "Read", or move into the reader's header?
- Attribution: where the reader shows `translation.name` and `licenseUrl`, which some public-domain texts still ask for.
- HelloAO rate limits under real traffic. The server's in-memory cache (200 chapters, per process) may need a shared cache before launch.
- Entry points: is "Continue reading" on Today a reader link, a hand-off, or both?
