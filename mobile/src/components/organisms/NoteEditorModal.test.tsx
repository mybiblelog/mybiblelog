import { Bible } from "@mybiblelog/shared";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { useAuthStore } from "@/src/stores/auth";
import { useEmailVerificationStore } from "@/src/stores/emailVerification";
import { useTagsStore } from "@/src/stores/passageNoteTags";
import { NoteEditorModal } from "./NoteEditorModal";

const passage = {
  startVerseId: Bible.makeVerseId(64, 1, 1),
  endVerseId: Bible.makeVerseId(64, 1, Bible.getChapterVerseCount(64, 1)),
};

beforeEach(() => {
  useTagsStore.setState({ state: { status: "ready", tags: [] }, sortOrder: "label:ascending" });
});

describe("NoteEditorModal initialPassages", () => {
  it("prefills a new note with the given passage", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    const { getByText } = await renderWithProviders(
      <NoteEditorModal
        visible
        initialPassages={[passage]}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />
    );

    expect(getByText("New Note")).toBeTruthy();
    expect(
      getByText(Bible.displayVerseRange(passage.startVerseId, passage.endVerseId))
    ).toBeTruthy();

    await fireEvent.press(getByText("Save"));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ passages: [passage], content: "", tags: [] })
    );
  });

  it("treats the prefilled draft as clean — closing does not prompt to discard", async () => {
    const onClose = jest.fn();
    const { getByText, queryByText } = await renderWithProviders(
      <NoteEditorModal visible initialPassages={[passage]} onClose={onClose} onSubmit={jest.fn()} />
    );

    await fireEvent.press(getByText("Close"));
    expect(queryByText("Discard changes?")).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("NoteEditorModal saving", () => {
  const type = "Typed before the save failed";

  afterEach(() => {
    useEmailVerificationStore.setState({ deadline: undefined, refusedByApi: false });
  });

  it("closes only once the note is saved, keeping the text when it isn't", async () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <NoteEditorModal visible onClose={onClose} onSubmit={onSubmit} />
    );
    await fireEvent.changeText(getByTestId("note-editor.content"), type);

    await fireEvent.press(getByTestId("note-editor.save"));
    expect(onClose).not.toHaveBeenCalled();
    expect(getByTestId("note-editor.error")).toBeTruthy();
    expect(getByTestId("note-editor.content").props.value).toBe(type);

    await fireEvent.press(getByTestId("note-editor.save"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(queryByTestId("note-editor.error")).toBeNull();
  });

  it("steps aside for the verify screen and comes back with the text", async () => {
    useAuthStore.setState({
      state: { status: "authenticated", session: { token: "tok", user: { email: "a@b.com" } } },
    } as never);
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <NoteEditorModal visible onClose={jest.fn()} onSubmit={jest.fn()} />
    );
    await fireEvent.changeText(getByTestId("note-editor.content"), type);

    await act(async () => useEmailVerificationStore.setState({ refusedByApi: true }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(queryByTestId("note-editor.content")).toBeNull();

    await act(async () => useEmailVerificationStore.setState({ refusedByApi: false }));
    expect(getByTestId("note-editor.content").props.value).toBe(type);
  });
});
