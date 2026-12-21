# In-app scripture reader

Status: **A2 + B2 built on web and mobile.** Clickable prototypes of every option, at phone and desktop sizes, exist as a separate design canvas. This doc records the options, the choice, and the decisions behind the implementation.

## Goals

1. Read a chapter in the app, select verses, take notes while reading, and see existing notes on the passage they cover.
2. Read the passages linked to a note without leaving the app.

Before the reader, every "Open in Bible" action handed off to an external app or site (`shared/bible/apps.ts`). The reader adds an in-app path. It does not replace the hand-off, which stays the only way to read licensed translations.

## Options

**Reading a chapter (A)**

- **A1 Inline markers.** Continuous paragraphs. A small badge marks where a note's passage starts, and tapping it opens the note in a bottom sheet (phone) or popover (desktop). Selecting verses brings up a floating bar: *Add note · Mark read*. Reading stays primary.
- **A2 Notes alongside.** The chapter's notes are listed in passage order in a drawer (phone) or side rail (desktop). Selecting verses opens the composer in that drawer, so the text stays visible while writing, and tapping more verses changes the range as you go.
- **A3 Inline expand.** Verses are separate rows, and verses with notes are tinted. Tapping a verse opens a tray under it with its notes, *Add note* and *Mark read*. The simplest model, but it moves the text and breaks paragraph flow.

**Reading a note's passages (B)**

- **B1 Focused reader.** The A reader, scoped to the note's passage: verses outside it fold behind "Show verses 1–13", the note is pinned, and ‹ › steps through multi-passage notes.
- **B2 Passage sheet.** A sheet (phone) or dialog (desktop) over the current screen with the note and then each passage's text stacked, each with *Mark as read* and *Open in reader*.

**Chosen: A2 + B2.** A2 puts writing while reading first: the composer sits beside the text instead of covering it, and the notes list doubles as the marker for which verses have notes (their verse numbers are also underlined in the text). B2 keeps the user where they were (Notes, Today), which suits a quick look, and its *Open in reader* link covers the cases B1 serves.

## Decisions

### The server tells the client when the version is substituted

HelloAO has no text for most licensed translations (NIV, ESV, NASB, NKJV, NLT…), so `getHelloaoTranslationId` falls back to BSB, or to the closest public-domain text for other locales. The reader says so ("Your NIV isn't available to read here. Showing the Berean Standard Bible.") and links to the user's Bible app.

Clients don't re-derive this from `bibleVersions`, because the deuterocanonical override also depends on the book. `ScripturePassageChunk.translation` carries `requestedVersion` and `isSubstitute`, set in `getPassageChunk`. Whether a non-default `helloaoId` is a real match or a stand-in was only recorded in code comments, so versions whose text is a stand-in now say so explicitly with `helloaoSubstitute: true`.

### One shared client binding, USFM on the wire

`fetchScripturePassage` and `fetchWholePassage` live in `shared/bible/api.ts`, like every other endpoint in `shared/<resource>/api.ts`, and web and mobile only bind them. They send `passage` as USFM (`JHN.3`, `NUM.21.8-9`), so this client code doesn't add to `usfm-client-migration`. Multi-chapter passages follow the `next` cursor, capped so a bad cursor can't loop forever.

### Notes in the reader come from the existing list endpoint

A chapter's notes are `GET /passage-notes` with the chapter as an inclusive passage filter, sorted by passage. No new endpoint is needed. The page size is capped at 50 (`MAX_PAGE_SIZE` in the handler), so `fetchAllPassageNotesInRange` pages through a chapter with more notes than that.

Mapping notes to verses and tapped verses to a range are pure functions in `shared/bible/reader.ts`, so web and mobile select and mark verses the same way and share one set of unit tests.

### The drawer composer saves directly; the full editor is one tap away

Writing in the drawer only takes text, because stopping to pick tags would pull the reader out of the text. *More options* hands the draft and the selected range to the existing editor (mobile `NoteEditorModal`, web `PassageNoteEditorModal`), and *Edit* on a note card opens the same editor, so there is still only one place that edits every field of a note.

### Passage links keep a real target

On web, a note's passage link still points at the chapter in the reader, so it can be opened in a new tab; a plain click opens the passage dialog instead. On mobile, reading needs a connection and an account (the scripture endpoint requires auth). When a passage's text can't load, the sheet offers the external Bible app in its place, so the link is never a dead end.

### "Mark as read" goes through the normal log-entry path

The end-of-chapter button logs the chapter. With verses selected, it logs just those verses. It calls the same create action as the rest of the app, so on mobile it goes through the offline mutation queue and shows up in progress, streaks and achievements exactly as a manual entry would.

### Chapter text is online-only for now

The API caches chapters in memory, but the clients don't. Offline reading on mobile needs an AsyncStorage cache keyed by translation and chapter, added through a schema-version migration per `mobile/docs/offline-storage.md`. It is deferred until usage justifies it and tracked as `reader-offline-text` in the tech debt register.

## Open questions

- Does "Open in Bible" stay in the chapter menu next to "Read", or move into the reader's header?
- Attribution: the reader shows `translation.name`, but not yet `licenseUrl`, which some public-domain texts still ask for.
- HelloAO rate limits under real traffic. The server's in-memory cache (200 chapters, per process) may need a shared cache.
- Entry points: is "Continue reading" on Today a reader link, a hand-off, or both?
