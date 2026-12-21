// Capture the focus effect so the test can simulate focus/blur transitions.
let mockFocusEffectCallback: (() => void | (() => void)) | null = null;
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useFocusEffect: (cb: () => void | (() => void)) => {
    mockFocusEffectCallback = cb;
  },
}));
jest.mock("@/src/api/notesApi", () => ({
  ...jest.requireActual("@/src/api/notesApi"),
  fetchNotesPage: jest.fn().mockResolvedValue({
    notes: [],
    meta: { offset: 0, limit: 10, size: 0 },
  }),
}));
jest.mock("@/src/api/tagsApi", () => ({
  ...jest.requireActual("@/src/api/tagsApi"),
  fetchTags: jest.fn().mockResolvedValue([]),
}));

import type { PassageNote } from "@mybiblelog/shared";
import { act, fireEvent, renderWithProviders, waitFor } from "@/src/test-utils/renderWithProviders";
import { fetchNotesPage } from "@/src/api/notesApi";
import { fetchTags } from "@/src/api/tagsApi";
import { initialNotesQuery, notesActions, useNotesStore } from "@/src/stores/passageNotes";
import { useConnectivityStore } from "@/src/stores/connectivity";
import { useTagsStore } from "@/src/stores/passageNoteTags";
import Notes from "@/app/(tabs)/notes/index";

function setNotes(notes: PassageNote[], totalSize = notes.length) {
  useNotesStore.setState({
    state: { status: "ready", notes, totalSize, isFetchingMore: false },
  });
}

beforeEach(() => {
  mockFocusEffectCallback = null;
  (fetchNotesPage as jest.Mock).mockClear();
  useNotesStore.setState({
    state: { status: "idle" },
    query: { ...initialNotesQuery, filterTags: [] },
  });
  const tags = [{ id: "t1", label: "Prayer", color: "#00aaf9", description: "", noteCount: 1 }];
  useTagsStore.setState({ state: { status: "ready", tags }, sortOrder: "label:ascending" });
  // The screen refetches tags on mount, and the awaited render lets that land.
  (fetchTags as jest.Mock).mockResolvedValue(tags);
});

describe("Notes screen", () => {
  it("shows a loading state while notes load", async () => {
    useNotesStore.setState({ state: { status: "loading" } });
    const { getByText } = await renderWithProviders(<Notes />);
    expect(getByText("Loading notes…")).toBeTruthy();
  });

  it("renders note cards with passages, content, and tag pills", async () => {
    setNotes([
      {
        id: "n1",
        content: "In the beginning",
        passages: [{ startVerseId: 101001001, endVerseId: 101001005 }],
        tags: ["t1"],
      },
    ]);
    const { getByText } = await renderWithProviders(<Notes />);
    expect(getByText("Genesis 1:1-5")).toBeTruthy();
    expect(getByText("In the beginning")).toBeTruthy();
    expect(getByText("Prayer")).toBeTruthy();
    expect(getByText("1 of 1 notes loaded")).toBeTruthy();
  });

  it("shows the empty state with a create CTA when there are no notes", async () => {
    setNotes([]);
    const { getByText } = await renderWithProviders(<Notes />);
    expect(getByText("No notes found")).toBeTruthy();
  });

  it("shows the error state with a translated message and a retry action", async () => {
    useNotesStore.setState({ state: { status: "error", code: "network_error" } });
    const { getByText } = await renderWithProviders(<Notes />);
    expect(getByText("Unable to load notes")).toBeTruthy();
    expect(
      getByText("Can't reach the server. Please check your connection and try again.")
    ).toBeTruthy();
    expect(getByText("Retry")).toBeTruthy();
  });

  it("keeps an open draft while the list reloads or the connection changes", async () => {
    setNotes([]);
    const { getByTestId } = await renderWithProviders(<Notes />);
    await fireEvent.press(getByTestId("notes.new"));
    await fireEvent.changeText(getByTestId("note-editor.content"), "Unsaved");

    const transitions = [
      () => useNotesStore.setState({ state: { status: "loading" } }),
      () => useNotesStore.setState({ state: { status: "error", code: "network_error" } }),
      () => useConnectivityStore.setState({ isOnline: false }),
      () => useConnectivityStore.setState({ isOnline: null }),
      () => setNotes([]),
    ];
    for (const transition of transitions) {
      await act(async () => transition());
      expect(getByTestId("note-editor.content").props.value).toBe("Unsaved");
    }
  });

  it("opens the note editor from the New button", async () => {
    setNotes([]);
    const { getByText, getAllByText } = await renderWithProviders(<Notes />);
    await fireEvent.press(getAllByText("New")[0]);
    expect(getByText("New Note")).toBeTruthy();
    expect(getByText("Add Passage")).toBeTruthy();
    expect(getByText("Choose Tags")).toBeTruthy();
  });

  it("prefills the new note editor with the active passage filter", async () => {
    setNotes([]);
    useNotesStore.setState({
      query: {
        ...initialNotesQuery,
        filterTags: [],
        filterPassageStartVerseId: 101001001,
        filterPassageEndVerseId: 101001005,
      },
    });
    const { getByText, getAllByText } = await renderWithProviders(<Notes />);
    await fireEvent.press(getAllByText("New")[0]);
    expect(getByText("New Note")).toBeTruthy();
    expect(getByText("Genesis 1:1-5")).toBeTruthy();
  });

  it("opens the new note editor empty when no passage filter is applied", async () => {
    setNotes([]);
    const { getByText, getAllByText } = await renderWithProviders(<Notes />);
    await fireEvent.press(getAllByText("New")[0]);
    expect(getByText("New Note")).toBeTruthy();
    expect(getByText("Add Passage")).toBeTruthy();
  });

  it("opens the card menu with edit and delete actions", async () => {
    setNotes([
      {
        id: "n1",
        content: "A note",
        passages: [],
        tags: [],
      },
    ]);
    const { getByLabelText, getByText } = await renderWithProviders(<Notes />);
    await fireEvent.press(getByLabelText("Note actions"));
    expect(getByText("Edit")).toBeTruthy();
    expect(getByText("Delete")).toBeTruthy();
  });

  it("opens the query sheet from the search button", async () => {
    setNotes([]);
    const { getByText, getAllByText } = await renderWithProviders(<Notes />);
    await fireEvent.press(getAllByText("Search · Filter · Sort")[0]);
    expect(getByText("Apply")).toBeTruthy();
    expect(getByText("Only untagged notes")).toBeTruthy();
    expect(getByText("Newest First")).toBeTruthy();
  });

  it("clears applied view options when the screen loses focus", async () => {
    setNotes([]);
    useNotesStore.setState({
      query: { ...initialNotesQuery, filterTags: [], searchText: "beginning" },
    });
    await renderWithProviders(<Notes />);

    let cleanup: void | (() => void);
    await act(() => {
      cleanup = mockFocusEffectCallback?.();
    });
    await act(async () => {
      if (typeof cleanup === "function") cleanup();
    });

    await waitFor(() => {
      expect(useNotesStore.getState().query).toEqual(initialNotesQuery);
    });
    expect(fetchNotesPage).toHaveBeenCalled();
  });

  it("does not reload on blur when no view options are applied", async () => {
    setNotes([]);
    await renderWithProviders(<Notes />);

    let cleanup: void | (() => void);
    await act(() => {
      cleanup = mockFocusEffectCallback?.();
    });
    await act(async () => {
      if (typeof cleanup === "function") cleanup();
    });

    expect(fetchNotesPage).not.toHaveBeenCalled();
  });

  it("keeps a deep-link passage filter set after the previous blur reset", async () => {
    setNotes([]);
    await renderWithProviders(<Notes />);

    // Leave the tab with no filters applied (blur is a no-op)...
    let cleanup: void | (() => void);
    await act(() => {
      cleanup = mockFocusEffectCallback?.();
    });
    await act(async () => {
      if (typeof cleanup === "function") cleanup();
    });

    // ...then openNotesForRange sets a passage filter before pushing the tab.
    await act(async () => {
      await notesActions.resetQuery({
        filterPassageStartVerseId: 101001001,
        filterPassageEndVerseId: 101050026,
        filterPassageMatching: "exclusive",
      });
    });

    // Re-focusing the screen must not clear the deep-link filter.
    await act(() => {
      mockFocusEffectCallback?.();
    });
    expect(useNotesStore.getState().query.filterPassageStartVerseId).toBe(101001001);
    expect(useNotesStore.getState().query.filterPassageEndVerseId).toBe(101050026);
  });
});
