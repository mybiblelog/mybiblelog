jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/src/api/scriptureApi", () => ({ fetchPassageText: jest.fn() }));
jest.mock("@/src/bible/openInBible", () => ({ openPassageInBible: jest.fn() }));
jest.mock("@/src/stores/logEntries", () => ({
  ...jest.requireActual("@/src/stores/logEntries"),
  logEntryActions: { createEntry: jest.fn().mockResolvedValue(undefined) },
}));

import { Bible, type PassageNote } from "@mybiblelog/shared";
import { router } from "expo-router";
import { fetchPassageText } from "@/src/api/scriptureApi";
import { openPassageInBible } from "@/src/bible/openInBible";
import { logEntryActions } from "@/src/stores/logEntries";
import { passagePreviewActions, usePassagePreviewStore } from "@/src/stores/passagePreview";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { PassagePreviewSheet } from "./PassagePreviewSheet";

const john = {
  startVerseId: Bible.makeVerseId(43, 3, 14),
  endVerseId: Bible.makeVerseId(43, 3, 15),
};
const numbers = {
  startVerseId: Bible.makeVerseId(4, 21, 8),
  endVerseId: Bible.makeVerseId(4, 21, 9),
};

const note: PassageNote = {
  id: "n1",
  content: "The serpent lifted up",
  passages: [john, numbers],
  tags: [],
};

const textFor = (range: typeof john, text: string) => ({
  blocks: [
    {
      type: "verse",
      chapter: Bible.parseVerseId(range.startVerseId).chapter,
      number: Bible.parseVerseId(range.startVerseId).verse,
      segments: [{ kind: "text", text }],
    },
  ],
  translation: {
    name: "King James Version",
    licenseUrl: "",
    requestedVersion: "KJV",
    isSubstitute: false,
  },
});

beforeEach(() => {
  jest.clearAllMocks();
  (fetchPassageText as jest.Mock).mockImplementation((start: number) =>
    start === john.startVerseId
      ? Promise.resolve(textFor(john, "As Moses lifted up the serpent"))
      : Promise.resolve(textFor(numbers, "Make thee a fiery serpent"))
  );
});

afterEach(async () => {
  await act(() => passagePreviewActions.close());
});

async function openSheet(passageIndex = 0) {
  const utils = await renderWithProviders(<PassagePreviewSheet />);
  await act(async () => {
    passagePreviewActions.open(note, passageIndex);
  });
  return utils;
}

describe("PassagePreviewSheet", () => {
  it("shows the note and each passage's text", async () => {
    const utils = await openSheet(1);
    expect(utils.getByText("The serpent lifted up")).toBeTruthy();
    expect(
      utils.getByText(Bible.displayVerseRange(john.startVerseId, john.endVerseId))
    ).toBeTruthy();
    expect(utils.getByText(/As Moses lifted up the serpent/)).toBeTruthy();
    expect(utils.getByText(/Make thee a fiery serpent/)).toBeTruthy();
    expect(utils.getByText("King James Version")).toBeTruthy();
  });

  it("logs a passage and marks it logged", async () => {
    const utils = await openSheet();
    await act(async () => {
      await fireEvent.press(utils.getAllByTestId("passage-preview.mark-read")[0]!);
    });
    expect(logEntryActions.createEntry).toHaveBeenCalledWith(expect.objectContaining(john));
    expect(utils.getByText(/Logged/)).toBeTruthy();
  });

  it("opens a passage's chapter in the reader and closes", async () => {
    const utils = await openSheet();
    await fireEvent.press(utils.getAllByTestId("passage-preview.open-in-reader")[1]!);
    expect(router.push).toHaveBeenCalledWith("/bible/read/4/21");
    expect(usePassagePreviewStore.getState().note).toBeNull();
  });

  it("falls back to the Bible app when a passage can't load", async () => {
    (fetchPassageText as jest.Mock).mockRejectedValue(new Error("offline"));
    (openPassageInBible as jest.Mock).mockResolvedValue(true);
    const utils = await openSheet();
    expect(utils.getAllByText("Couldn't load this passage.")).toHaveLength(2);

    await fireEvent.press(utils.getAllByText("Open in Bible")[0]!);
    expect(openPassageInBible).toHaveBeenCalledWith(
      john.startVerseId,
      john.endVerseId,
      expect.any(Object)
    );
  });
});
