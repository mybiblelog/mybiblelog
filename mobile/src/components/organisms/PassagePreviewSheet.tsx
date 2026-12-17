import dayjs from "dayjs";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  Bible,
  groupPassageBlocks,
  type NotePassage,
  type PassageNote,
  type PassageTranslation,
  type ReaderSection,
} from "@mybiblelog/shared";
import { fetchPassageText } from "@/src/api/scriptureApi";
import { openPassageInBible } from "@/src/bible/openInBible";
import { spacing } from "@/src/design";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { reportHandledError } from "@/src/observability/sentry";
import { logEntryActions } from "@/src/stores/logEntries";
import { passagePreviewActions, usePassagePreview } from "@/src/stores/passagePreview";
import { useSettingsValue } from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";
import { Button } from "../atoms/Button";
import { Skeleton } from "../atoms/Skeleton";
import { Text } from "../atoms/Text";
import { TranslationNotice } from "../molecules/TranslationNotice";
import { BottomSheet } from "./BottomSheet";
import { ChapterText } from "./ChapterText";

type PassageItem = {
  range: NotePassage;
  status: "loading" | "ready" | "error";
  sections: ReaderSection[];
};

/**
 * Global passage sheet (web `PassagePreviewModal.vue`). Rendered once at the
 * root layout; a note card's passage link opens it. Shows the note, then each
 * passage's text with Mark as read and Open in reader, so a note's passages
 * can be read without leaving the screen. When the text can't load (offline,
 * signed out), each passage offers the external Bible app instead.
 */
export function PassagePreviewSheet() {
  const { note, activePassageIndex } = usePassagePreview();
  // Keyed per note, so the body's state starts fresh from each note's passages.
  return (
    <BottomSheet visible={note !== null} onClose={passagePreviewActions.close}>
      {note ? (
        <PassagePreviewBody key={note.id} note={note} activePassageIndex={activePassageIndex} />
      ) : null}
    </BottomSheet>
  );
}

function PassagePreviewBody({
  note,
  activePassageIndex,
}: {
  note: PassageNote;
  activePassageIndex: number;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { showToast } = useToast();
  const settings = useSettingsValue();
  const bibleVersion = settings?.preferredBibleVersion;

  const [items, setItems] = useState<PassageItem[]>(() =>
    note.passages.map((range) => ({ range, status: "loading", sections: [] }))
  );
  const [translation, setTranslation] = useState<PassageTranslation | null>(null);
  const [logged, setLogged] = useState<ReadonlySet<number>>(new Set());

  // TECH-DEBT(reader-offline-text): no on-device text cache, so offline every passage errors.
  useEffect(() => {
    let cancelled = false;
    note.passages.forEach((range, index) => {
      fetchPassageText(range.startVerseId, range.endVerseId, bibleVersion)
        .then(({ blocks, translation: served }) => {
          if (cancelled) return;
          setTranslation((current) => current ?? served);
          setItems((current) =>
            current.map((item, i) =>
              i === index
                ? { ...item, status: "ready", sections: groupPassageBlocks(blocks) }
                : item
            )
          );
        })
        .catch((err: unknown) => {
          reportHandledError(err, { op: "passagePreview.load" });
          if (cancelled) return;
          setItems((current) =>
            current.map((item, i) => (i === index ? { ...item, status: "error" } : item))
          );
        });
    });
    return () => {
      cancelled = true;
    };
  }, [note, bibleVersion]);

  const markRead = (index: number, range: NotePassage) => {
    void logEntryActions
      .createEntry({ date: dayjs().format("YYYY-MM-DD"), ...range })
      .then(() => setLogged((current) => new Set(current).add(index)));
  };

  const openInReader = (range: NotePassage) => {
    const { book, chapter } = Bible.parseVerseId(range.startVerseId);
    passagePreviewActions.close();
    router.push(`/bible/read/${book}/${chapter}`);
  };

  const openInApp = (range: NotePassage) => {
    void (async () => {
      const ok = await openPassageInBible(range.startVerseId, range.endVerseId, {
        preferredBibleApp: settings?.preferredBibleApp,
        preferredBibleVersion: settings?.preferredBibleVersion,
      });
      if (!ok) showToast({ type: "error", message: t("calendar_open_bible_failed") });
    })();
  };

  return (
    <ScrollView testID="passage-preview.sheet" contentContainerStyle={styles.content}>
      <Text variant="heading">{t("passage_preview_title")}</Text>
      {note.content ? (
        <Text variant="bodyRegular" color="textBody" style={styles.note}>
          {note.content}
        </Text>
      ) : null}
      {translation ? <TranslationNotice translation={translation} /> : null}

      {items.map((item, index) => {
        const label = Bible.displayVerseRange(
          item.range.startVerseId,
          item.range.endVerseId,
          locale
        );
        return (
          <View key={`${item.range.startVerseId}-${item.range.endVerseId}`} style={styles.passage}>
            <Text
              variant="bodyStrong"
              color={index === activePassageIndex ? "link" : "text"}
              style={styles.ref}
            >
              {label}
            </Text>
            {item.status === "loading" ? (
              <View style={styles.loading}>
                <Skeleton height={14} />
                <Skeleton height={14} width="70%" />
              </View>
            ) : item.status === "error" ? (
              <Text variant="body" color="mutedText">
                {t("passage_preview_load_failed")}
              </Text>
            ) : (
              <ChapterText sections={item.sections} showChapterBreaks />
            )}
            <View style={styles.actions}>
              {logged.has(index) ? (
                <Text variant="label" color="success">
                  ✓ {t("passage_preview_logged")}
                </Text>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  label={t("reader_mark_read")}
                  testID="passage-preview.mark-read"
                  onPress={() => markRead(index, item.range)}
                />
              )}
              {item.status === "error" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  label={t("menu_open_in_bible")}
                  onPress={() => openInApp(item.range)}
                />
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  label={t("passage_preview_open_in_reader")}
                  rightIcon="chevron-forward"
                  testID="passage-preview.open-in-reader"
                  onPress={() => openInReader(item.range)}
                />
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm, paddingBottom: spacing.md },
  note: { marginTop: spacing["2xs"] },
  passage: { marginTop: spacing.sm },
  ref: { marginBottom: spacing.xs },
  loading: { gap: spacing.xs },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
