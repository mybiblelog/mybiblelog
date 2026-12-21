const mockParams = { book: "43", chapter: "3" };
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/src/api/scriptureApi", () => ({
  fetchPassageChunk: jest.fn(),
  fetchNotesInRange: jest.fn(),
  fetchPassageText: jest.fn(),
}));
jest.mock("@/src/api/notesApi", () => ({
  ...jest.requireActual("@/src/api/notesApi"),
  createNote: jest.fn(),
  fetchNoteCountsByBook: jest.fn().mockResolvedValue({}),
}));
jest.mock("@/src/api/tagsApi", () => ({
  ...jest.requireActual("@/src/api/tagsApi"),
  fetchTags: jest.fn().mockResolvedValue([]),
}));
jest.mock("@/src/stores/logEntries", () => ({
  ...jest.requireActual("@/src/stores/logEntries"),
  logEntryActions: { createEntry: jest.fn().mockResolvedValue(undefined) },
}));

import { Bible, type PassageNote, type ScripturePassageChunk } from "@mybiblelog/shared";
import { router } from "expo-router";
import { createNote } from "@/src/api/notesApi";
import { fetchNotesInRange, fetchPassageChunk } from "@/src/api/scriptureApi";
import { logEntryActions } from "@/src/stores/logEntries";
import { useUserSettingsStore } from "@/src/stores/userSettings";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import ChapterReaderScreen from "@/app/(tabs)/bible/read/[book]/[chapter]";

const v = (verse: number) => Bible.makeVerseId(43, 3, verse);

const chunk: ScripturePassageChunk = {
  blocks: [
    { type: "section_heading", chapter: 3, text: "You Must Be Born Again" },
    {
      type: "verse",
      chapter: 3,
      number: 1,
      segments: [{ kind: "text", text: "There was a man." }],
    },
    {
      type: "verse",
      chapter: 3,
      number: 2,
      segments: [{ kind: "text", text: "He came by night." }],
    },
    {
      type: "verse",
      chapter: 3,
      number: 3,
      segments: [{ kind: "text", text: "Verily, verily.", wordsOfJesus: true }],
    },
  ],
  translation: {
    name: "Berean Standard Bible",
    licenseUrl: "",
    requestedVersion: "NIV",
    isSubstitute: true,
  },
  next: null,
};

const existingNote: PassageNote = {
  id: "n1",
  content: "Born from above",
  passages: [{ startVerseId: v(3), endVerseId: v(3) }],
  tags: [],
};

beforeEach(() => {
  mockParams.book = "43";
  mockParams.chapter = "3";
  jest.clearAllMocks();
  (fetchPassageChunk as jest.Mock).mockResolvedValue(chunk);
  (fetchNotesInRange as jest.Mock).mockResolvedValue([existingNote]);
  useUserSettingsStore.setState({
    state: {
      status: "ready",
      settings: {
        lookBackDate: "2026-01-01",
        dailyVerseCountGoal: 86,
        preferredBibleVersion: "NIV",
        preferredBibleApp: "",
      },
      isRefreshingFromServer: false,
    },
  });
});

describe("Chapter reader screen", () => {
  it("shows the chapter in the reader's version, with the substitute notice", async () => {
    const utils = await renderWithProviders(<ChapterReaderScreen />);

    expect(fetchPassageChunk).toHaveBeenCalledWith("JHN.3", "NIV");
    expect(fetchNotesInRange).toHaveBeenCalledWith(v(1), v(36));
    expect(utils.getByText("You Must Be Born Again")).toBeTruthy();
    expect(utils.getByText("Verily, verily.")).toBeTruthy();
    expect(utils.getByTestId("reader.translation-notice")).toHaveTextContent(
      /isn't available to read here\. Showing the Berean Standard Bible\./
    );
    expect(utils.getByText("1 note in this chapter")).toBeTruthy();
  });

  it("selecting verses opens the composer and saves a note on them", async () => {
    const created = {
      ...existingNote,
      id: "n2",
      passages: [{ startVerseId: v(1), endVerseId: v(2) }],
    };
    (createNote as jest.Mock).mockResolvedValue(created);
    const utils = await renderWithProviders(<ChapterReaderScreen />);

    await fireEvent.press(utils.getByTestId("reader.verse-1"));
    await fireEvent.press(utils.getByTestId("reader.verse-2"));
    expect(utils.getByText(`New note on ${Bible.displayVerseRange(v(1), v(2))}`)).toBeTruthy();

    await fireEvent.changeText(utils.getByTestId("reader.note-draft"), "Nicodemus came at night");
    await fireEvent.press(utils.getByTestId("reader.note-save"));

    expect(createNote).toHaveBeenCalledWith({
      content: "Nicodemus came at night",
      passages: [{ startVerseId: v(1), endVerseId: v(2) }],
      tags: [],
    });
    expect(utils.queryByTestId("reader.note-composer")).toBeNull();
  });

  it("marks the whole chapter as read, or just the selected verses", async () => {
    const utils = await renderWithProviders(<ChapterReaderScreen />);

    await fireEvent.press(utils.getByTestId("reader.mark-read"));
    expect(logEntryActions.createEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ startVerseId: v(1), endVerseId: v(36) })
    );

    await fireEvent.press(utils.getByTestId("reader.verse-2"));
    await fireEvent.press(utils.getByTestId("reader.mark-read"));
    expect(logEntryActions.createEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ startVerseId: v(2), endVerseId: v(2) })
    );
  });

  it("moves to the next chapter", async () => {
    const utils = await renderWithProviders(<ChapterReaderScreen />);
    await fireEvent.press(utils.getByTestId("reader.next"));
    expect(router.replace).toHaveBeenCalledWith("/bible/read/43/4");
  });

  it("offers a retry when the chapter can't load", async () => {
    (fetchPassageChunk as jest.Mock).mockRejectedValueOnce(new Error("offline"));
    const utils = await renderWithProviders(<ChapterReaderScreen />);
    expect(utils.getByText("Couldn't load this chapter.")).toBeTruthy();

    await act(async () => {
      await fireEvent.press(utils.getByText("Try again"));
    });
    expect(utils.getByText("Verily, verily.")).toBeTruthy();
  });

  it.each([
    [{ book: "43", chapter: "22" }, "redirect:/bible/43"],
    [{ book: "43", chapter: "x" }, "redirect:/bible/43"],
    [{ book: "999", chapter: "1" }, "redirect:/bible"],
  ])("redirects an invalid chapter %j", async (params, expected) => {
    Object.assign(mockParams, params);
    const utils = await renderWithProviders(<ChapterReaderScreen />);
    expect(utils.getByText(expected)).toBeTruthy();
  });
});
