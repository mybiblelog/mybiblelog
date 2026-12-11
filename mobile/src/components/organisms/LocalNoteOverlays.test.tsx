import { Bible, type PassageNote } from "@mybiblelog/shared";
import { Text, TouchableOpacity } from "react-native";
import { fireEvent, renderWithProviders, waitFor } from "@/src/test-utils/renderWithProviders";
import { useLocalNoteOverlays } from "./LocalNoteOverlays";

function Harness({ note }: { note: PassageNote }) {
  const { openMenu, activeId, overlays } = useLocalNoteOverlays();
  return (
    <>
      <Text>{`active:${activeId ?? "none"}`}</Text>
      <TouchableOpacity onPress={() => openMenu(note)}>
        <Text>Open Menu</Text>
      </TouchableOpacity>
      {overlays}
    </>
  );
}

const note: PassageNote = {
  id: "n1",
  content: "In the beginning…",
  passages: [{ startVerseId: Bible.makeVerseId(1, 1, 1), endVerseId: Bible.makeVerseId(1, 1, 5) }],
  tags: [],
};

describe("useLocalNoteOverlays", () => {
  it("marks the note active while its menu and delete confirmation are open", async () => {
    const { getByText } = await renderWithProviders(<Harness note={note} />);
    expect(getByText("active:none")).toBeTruthy();

    await fireEvent.press(getByText("Open Menu"));
    expect(getByText("active:n1")).toBeTruthy();

    await fireEvent.press(getByText("Delete"));
    expect(getByText("active:n1")).toBeTruthy();

    await fireEvent.press(getByText("Cancel"));
    await waitFor(() => expect(getByText("active:none")).toBeTruthy());
  });
});
