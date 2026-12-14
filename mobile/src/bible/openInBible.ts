import { AppState, Linking, Platform } from "react-native";
import {
  Bible,
  BibleApps,
  bibleApps,
  getReadingLink,
  type ReadingLink,
  type ReadingPlatform,
} from "@mybiblelog/shared";
import { justOpenedActions } from "@/src/stores/justOpened";

export type OpenInBiblePrefs = {
  preferredBibleApp?: string;
  preferredBibleVersion?: string;
};

function readingPlatform(): ReadingPlatform {
  return Platform.OS === "android" ? "android" : "ios";
}

let pendingPromptSub: ReturnType<typeof AppState.addEventListener> | null = null;

/**
 * Raise the "Just Opened" prompt only after the app has left the foreground for
 * the external Bible app and come back. Opening the passage backgrounds us, and
 * showing the prompt immediately would start its fade-in mid background
 * transition, where the animation stalls and freezes at partial opacity until
 * some later redraw. Waiting for a real foreground round-trip lets the enter
 * animation play entirely in-foreground, and matches the intent: prompt the
 * user to log the reading when they return.
 */
function promptWhenForegrounded(startVerseId: number, endVerseId: number): void {
  let leftForeground = false;
  pendingPromptSub?.remove();
  pendingPromptSub = AppState.addEventListener("change", (state) => {
    if (state !== "active") {
      leftForeground = true;
      return;
    }
    if (!leftForeground) return;
    pendingPromptSub?.remove();
    pendingPromptSub = null;
    justOpenedActions.openPrompt(startVerseId, endVerseId);
  });
}

/**
 * Opens the user's preferred Bible app/site to the passage's starting chapter,
 * then raises the "Just Opened" prompt (via the just-opened store) once the user
 * returns to the app, so they can log the reading — mirroring web's
 * `useOpenInBible`.
 * `endVerseId` is only carried into that prompt; the reading link itself always
 * targets the start chapter. Resolves to the link that opened — whose
 * `substitution` says when it isn't the reader's own app and translation — or
 * `null` (without prompting) if nothing could be opened.
 */
export async function openPassageInBible(
  startVerseId: number,
  endVerseId: number,
  prefs: OpenInBiblePrefs
): Promise<ReadingLink | null> {
  const start = Bible.parseVerseId(startVerseId);
  if (!start.book || !start.chapter) return null;

  const platform = readingPlatform();
  const primary = getReadingLink(
    prefs.preferredBibleApp || undefined,
    prefs.preferredBibleVersion || undefined,
    start.book,
    start.chapter,
    platform
  );

  try {
    await Linking.openURL(primary.url);
    promptWhenForegrounded(startVerseId, endVerseId);
    return primary;
  } catch {
    // The app isn't installed (or its deep link failed): open its website, or
    // Bible Gateway, in the same translation where that site offers it.
    const fallbackApp = bibleApps[primary.app].webEquivalent ?? BibleApps.BIBLEGATEWAY;
    const fallback = getReadingLink(
      fallbackApp,
      primary.version,
      start.book,
      start.chapter,
      platform
    );
    const requested = primary.substitution ?? {
      requestedApp: primary.app,
      requestedVersion: primary.version,
    };
    const link: ReadingLink = {
      ...fallback,
      substitution: {
        reason: fallback.substitution?.reason ?? "app-unavailable-on-platform",
        requestedApp: requested.requestedApp,
        requestedVersion: requested.requestedVersion,
      },
    };
    try {
      await Linking.openURL(link.url);
      promptWhenForegrounded(startVerseId, endVerseId);
      return link;
    } catch {
      return null;
    }
  }
}
