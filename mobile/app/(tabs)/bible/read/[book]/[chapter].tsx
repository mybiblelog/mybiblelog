import dayjs from "dayjs";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import {
  Bible,
  extendVerseSelection,
  getChapterRange,
  verseSpanToRange,
  type PassageNote,
  type VerseSpan,
} from "@mybiblelog/shared";
import {
  Button,
  ChapterText,
  ErrorState,
  IconButton,
  NoteEditorModal,
  ReaderNotesDrawer,
  Screen,
  ScreenHeader,
  Skeleton,
  TranslationNotice,
} from "@/src/components";
import { spacing } from "@/src/design";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { useChapterReader } from "@/src/reader/useChapterReader";
import { logEntryActions } from "@/src/stores/logEntries";
import { notesActions } from "@/src/stores/passageNotes";
import { tagActions } from "@/src/stores/passageNoteTags";
import { useSettingsValue } from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";

/** What the note editor opens with: a new note's passage and draft, or a note to edit. */
type EditorState = { draft: string } | { note: PassageNote } | null;

export default function ChapterReaderScreen() {
  const params = useLocalSearchParams<{ book?: string; chapter?: string }>();
  const bookIndex = Number(params.book);
  const chapterIndex = Number(params.chapter);
  // Every book the shared metadata knows, deuterocanonical ones included (as web `valid-book`).
  const validBook =
    /^\d+$/.test(params.book ?? "") &&
    Bible.getAllBooks().some((book) => book.bibleOrder === bookIndex);

  if (!validBook) return <Redirect href="/bible" />;
  const validChapter =
    /^\d+$/.test(params.chapter ?? "") &&
    chapterIndex >= 1 &&
    chapterIndex <= Bible.getBookChapterCount(bookIndex);
  if (!validChapter) return <Redirect href={`/bible/${bookIndex}`} />;

  // Keyed so moving chapter starts with a clean selection and draft.
  return (
    <ChapterReader
      key={`${bookIndex}.${chapterIndex}`}
      bookIndex={bookIndex}
      chapterIndex={chapterIndex}
    />
  );
}

function ChapterReader({ bookIndex, chapterIndex }: { bookIndex: number; chapterIndex: number }) {
  const t = useT();
  const { locale } = useLocale();
  const { showToast } = useToast();
  const settings = useSettingsValue();
  const { status, sections, translation, chapterNotes, notedVerses, reload } = useChapterReader(
    bookIndex,
    chapterIndex,
    settings?.preferredBibleVersion
  );

  const [selection, setSelection] = useState<VerseSpan | null>(null);
  const [draft, setDraft] = useState("");
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<EditorState>(null);

  const chapterCount = Bible.getBookChapterCount(bookIndex);
  const title = `${Bible.getBookName(bookIndex, locale)} ${chapterIndex}`;
  const chapterRange = useMemo(
    () => getChapterRange(bookIndex, chapterIndex),
    [bookIndex, chapterIndex]
  );
  const selectionRange = selection ? verseSpanToRange(bookIndex, chapterIndex, selection) : null;
  const selectionLabel = selectionRange
    ? Bible.displayVerseRange(selectionRange.startVerseId, selectionRange.endVerseId, locale)
    : "";
  const markRange = selectionRange ?? chapterRange;
  const markLabel = Bible.displayVerseRange(markRange.startVerseId, markRange.endVerseId, locale);
  const focusedSpan = chapterNotes.find(({ note }) => note.id === focusedNoteId)?.span ?? null;

  const goToChapter = (chapter: number) => router.replace(`/bible/read/${bookIndex}/${chapter}`);

  const tapVerse = useCallback((verse: number) => {
    setFocusedNoteId(null);
    setSelection((current) => extendVerseSelection(current, verse));
  }, []);

  const clearSelection = () => {
    setSelection(null);
    setDraft("");
  };

  const markRead = () => {
    void logEntryActions
      .createEntry({ date: dayjs().format("YYYY-MM-DD"), ...markRange })
      .then(() => {
        showToast({ type: "success", message: t("reader_logged", { passage: markLabel }) });
        setSelection(null);
      });
  };

  const saveNote = () => {
    if (!selectionRange || !draft.trim()) return;
    setSaving(true);
    void notesActions
      .create({ content: draft, passages: [selectionRange], tags: [] })
      .then((created) => {
        setSaving(false);
        if (!created) {
          showToast({ type: "error", message: t("note_could_not_save") });
          return;
        }
        clearSelection();
        setFocusedNoteId(created.id);
      });
  };

  const openEditor = (state: EditorState) => {
    // The editor's tag selector needs the tags, which normally load from the Notes screens.
    void tagActions.loadTags();
    setEditor(state);
  };

  return (
    <Screen testID="screen.bible.read">
      <ScreenHeader
        padded
        back
        title={title}
        right={
          <View style={styles.headerNav}>
            <IconButton
              name="chevron-back"
              accessibilityLabel={t("reader_previous_chapter")}
              disabled={chapterIndex <= 1}
              onPress={() => goToChapter(chapterIndex - 1)}
            />
            <IconButton
              name="chevron-forward"
              testID="reader.next"
              accessibilityLabel={t("reader_next_chapter")}
              disabled={chapterIndex >= chapterCount}
              onPress={() => goToChapter(chapterIndex + 1)}
            />
          </View>
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {status === "error" ? (
          <ErrorState
            title={t("reader_load_failed")}
            text={t("reader_load_failed_hint")}
            retryLabel={t("reader_retry")}
            onRetry={() => void reload()}
          />
        ) : (
          <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
            {status === "loading" ? (
              <View style={styles.loading} testID="reader.loading">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} height={16} width={i % 3 === 2 ? "60%" : "100%"} />
                ))}
              </View>
            ) : (
              <>
                {translation ? (
                  <TranslationNotice translation={translation} range={chapterRange} />
                ) : null}
                <ChapterText
                  testID="reader.text"
                  sections={sections}
                  onTapVerse={tapVerse}
                  selection={selection}
                  notedVerses={notedVerses}
                  highlight={focusedSpan}
                />
                <View style={styles.footer}>
                  <Button
                    variant="secondary"
                    label={t("reader_mark_passage_read", { passage: markLabel })}
                    testID="reader.mark-read"
                    fullWidth
                    onPress={markRead}
                  />
                  {chapterIndex < chapterCount ? (
                    <Button
                      variant="ghost"
                      label={`${Bible.getBookName(bookIndex, locale)} ${chapterIndex + 1}`}
                      rightIcon="chevron-forward"
                      onPress={() => goToChapter(chapterIndex + 1)}
                    />
                  ) : null}
                </View>
              </>
            )}
          </ScrollView>
        )}

        <ReaderNotesDrawer
          chapterNotes={chapterNotes}
          selectionLabel={selectionLabel}
          draft={draft}
          onChangeDraft={setDraft}
          focusedNoteId={focusedNoteId}
          saving={saving}
          onSave={saveNote}
          onCancel={clearSelection}
          onMarkRead={markRead}
          onMoreOptions={() => openEditor({ draft })}
          onFocusNote={(id) => {
            setSelection(null);
            setFocusedNoteId(id);
          }}
          onEditNote={(note) => openEditor({ note })}
        />
      </KeyboardAvoidingView>

      <NoteEditorModal
        visible={editor !== null}
        initialNote={editor && "note" in editor ? editor.note : null}
        initialPassages={selectionRange ? [selectionRange] : [chapterRange]}
        initialContent={editor && "draft" in editor ? editor.draft : undefined}
        onClose={() => setEditor(null)}
        onSubmit={(input) => {
          const { id, ...rest } = input;
          const request = id ? notesActions.update({ ...rest, id }) : notesActions.create(rest);
          void request.then((saved) => {
            if (!saved) {
              showToast({ type: "error", message: t("note_could_not_save") });
              return;
            }
            if (!id) clearSelection();
            setFocusedNoteId(saved.id);
          });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerNav: { flexDirection: "row" },
  content: {
    paddingHorizontal: spacing.pageGutter,
    paddingBottom: spacing["2xl"],
    gap: spacing.sm,
  },
  loading: { gap: spacing.sm, marginTop: spacing.md },
  footer: { gap: spacing.xs, marginTop: spacing.md, alignItems: "center" },
});
