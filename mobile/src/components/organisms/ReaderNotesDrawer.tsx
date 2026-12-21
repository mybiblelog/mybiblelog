import { Bible, type ChapterNote, type PassageNote } from "@mybiblelog/shared";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { radius, spacing, useTheme } from "@/src/design";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { useTagsList } from "@/src/stores/passageNoteTags";
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { TagPill } from "../atoms/TagPill";
import { Text } from "../atoms/Text";
import { InputField } from "../molecules/InputField";

type Props = {
  chapterNotes: ChapterNote<PassageNote>[];
  /** The selected verses as a reference; set, the composer shows. */
  selectionLabel: string;
  draft: string;
  onChangeDraft: (draft: string) => void;
  focusedNoteId: string | null;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onMarkRead: () => void;
  onMoreOptions: () => void;
  onFocusNote: (noteId: string | null) => void;
  onEditNote: (note: PassageNote) => void;
};

// Share of the window the open drawer may take, so the text stays in view
// above it while the reader writes.
const OPEN_HEIGHT_RATIO = 0.55;

/**
 * The reader's notes drawer (web `ReaderNotesRail.vue` at phone width): docked
 * under the chapter text, collapsed to a header until opened. Selecting verses
 * opens it with an inline composer for a note on those verses.
 */
export function ReaderNotesDrawer({
  chapterNotes,
  selectionLabel,
  draft,
  onChangeDraft,
  focusedNoteId,
  saving,
  onSave,
  onCancel,
  onMarkRead,
  onMoreOptions,
  onFocusNote,
  onEditNote,
}: Props) {
  const t = useT();
  const { colors, shadows } = useTheme();
  const { height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  // Always open for the composer, so a selection never hides the box you type in.
  const isOpen = expanded || selectionLabel !== "";

  const count = chapterNotes.length;
  const headerLabel =
    count === 0
      ? t("reader_notes_none")
      : count === 1
        ? t("reader_notes_count_one", { count })
        : t("reader_notes_count_other", { count });

  return (
    <View
      testID="reader.notes-drawer"
      style={[
        styles.drawer,
        shadows.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        testID="reader.notes-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setExpanded(!isOpen)}
        style={styles.header}
      >
        <Text variant="label" style={styles.headerLabel}>
          {headerLabel}
        </Text>
        <Icon name={isOpen ? "chevron-down" : "chevron-up"} size={18} color="mutedText" />
      </Pressable>

      {isOpen ? (
        <ScrollView
          style={{ maxHeight: height * OPEN_HEIGHT_RATIO }}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          {selectionLabel ? (
            <View testID="reader.note-composer" style={styles.composer}>
              <Text variant="bodyStrong">{t("reader_new_note", { passage: selectionLabel })}</Text>
              <Text variant="caption" color="mutedText">
                {t("reader_extend_hint")}
              </Text>
              <InputField
                testID="reader.note-draft"
                value={draft}
                onChangeText={onChangeDraft}
                placeholder={t("reader_note_placeholder")}
                accessibilityLabel={t("reader_new_note", { passage: selectionLabel })}
                multiline
                style={styles.draft}
              />
              <View style={styles.composerActions}>
                <Button
                  size="sm"
                  variant="ghost"
                  label={t("reader_mark_read")}
                  onPress={onMarkRead}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  label={t("reader_more_options")}
                  onPress={onMoreOptions}
                />
              </View>
              <View style={styles.composerActions}>
                <Button size="sm" variant="secondary" label={t("cancel")} onPress={onCancel} />
                <Button
                  size="sm"
                  label={t("save")}
                  testID="reader.note-save"
                  loading={saving}
                  disabled={saving || draft.trim() === ""}
                  onPress={onSave}
                />
              </View>
            </View>
          ) : (
            <Text variant="caption" color="mutedText">
              {t("reader_notes_empty_hint")}
            </Text>
          )}

          {chapterNotes.map(({ note }) => (
            <ReaderNoteCard
              key={note.id}
              note={note}
              active={note.id === focusedNoteId}
              onFocus={() => onFocusNote(note.id === focusedNoteId ? null : note.id)}
              onEdit={() => onEditNote(note)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function ReaderNoteCard({
  note,
  active,
  onFocus,
  onEdit,
}: {
  note: PassageNote;
  active: boolean;
  onFocus: () => void;
  onEdit: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { colors } = useTheme();
  const tags = useTagsList();
  const noteTags = note.tags
    .map((id) => tags.find((tag) => tag.id === id))
    .filter((tag): tag is NonNullable<typeof tag> => tag !== undefined);
  const passagesLabel = note.passages
    .map((p) => Bible.displayVerseRange(p.startVerseId, p.endVerseId, locale))
    .join("; ");

  return (
    <View
      testID="reader.note-card"
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: active ? colors.link : colors.border,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={onFocus}
      >
        <Text variant="caption" color="link">
          {passagesLabel}
        </Text>
        {note.content ? (
          <Text variant="bodyRegular" color="textBody" numberOfLines={active ? undefined : 3}>
            {note.content}
          </Text>
        ) : null}
      </Pressable>
      <View style={styles.cardFooter}>
        <View style={styles.pillRow}>
          {noteTags.map((tag) => (
            <TagPill key={tag.id} label={tag.label} color={tag.color} size="sm" />
          ))}
        </View>
        <Button size="sm" variant="ghost" label={t("edit")} onPress={onEdit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.pageGutter,
  },
  header: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  headerLabel: { flex: 1 },
  body: { gap: spacing.sm, paddingBottom: spacing.md },
  composer: { gap: spacing.xs },
  draft: { minHeight: 96, textAlignVertical: "top" },
  composerActions: { flexDirection: "row", justifyContent: "space-between", gap: spacing.xs },
  card: { borderWidth: 1, borderRadius: radius.card, padding: spacing.sm, gap: spacing["2xs"] },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pillRow: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
});
