import { Bible, type PassageNote } from "@mybiblelog/shared";
import { StyleSheet } from "react-native";
import { usePassagePreviewStore } from "@/src/stores/passagePreview";
import { fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { NoteCard } from "./NoteCard";

const note: PassageNote = {
  id: "n1",
  content: "In the beginning…",
  passages: [
    {
      startVerseId: Bible.makeVerseId(1, 1, 1),
      endVerseId: Bible.makeVerseId(1, 1, 5),
    },
  ],
  tags: [],
};

describe("NoteCard", () => {
  it("opens the note's passages in the passage sheet when pressed", async () => {
    const { getByRole } = await renderWithProviders(
      <NoteCard note={note} onPressMenu={jest.fn()} />
    );

    await fireEvent.press(getByRole("link"));

    expect(usePassagePreviewStore.getState()).toEqual({ note, activePassageIndex: 0 });
  });

  it("still opens the note menu from the menu button", async () => {
    const onPressMenu = jest.fn();
    const { getByLabelText } = await renderWithProviders(
      <NoteCard note={note} onPressMenu={onPressMenu} />
    );

    await fireEvent.press(getByLabelText("Note actions"));

    expect(onPressMenu).toHaveBeenCalledWith(note);
  });

  it("keeps the menu button on the right edge when the note has no passages", async () => {
    const { getByLabelText } = await renderWithProviders(
      <NoteCard note={{ ...note, passages: [] }} onPressMenu={jest.fn()} />
    );

    // Without a passage list to take up the slack, only `marginLeft: auto`
    // keeps the menu off the left edge.
    const style = StyleSheet.flatten(getByLabelText("Note actions").props.style);
    expect(style.marginLeft).toBe("auto");
  });
});
