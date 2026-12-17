import type { ReaderSection, ReaderVerse, VerseSpan } from "@mybiblelog/shared";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";
import { spacing, useTheme } from "@/src/design";
import { useT } from "@/src/i18n/LocaleProvider";
import { Text } from "../atoms/Text";

type Props = {
  sections: ReaderSection[];
  /** Called with a verse number when the reader taps a verse. Omit for display-only text. */
  onTapVerse?: (verse: number) => void;
  selection?: VerseSpan | null;
  /** Verses some note covers; their numbers are marked. */
  notedVerses?: ReadonlySet<number>;
  /** Verses to highlight, e.g. the note the reader picked. */
  highlight?: VerseSpan | null;
  /** Label chapter changes, for passages that span chapters. */
  showChapterBreaks?: boolean;
  testID?: string;
};

const NO_VERSES: ReadonlySet<number> = new Set();

const inSpan = (span: VerseSpan | null | undefined, verse: ReaderVerse) =>
  !!span && verse.number >= span[0] && verse.number <= span[1];

/**
 * Scripture text as paragraphs of verses (web `ChapterText.vue`). Each
 * section's verses share one `Text` so they wrap as prose; a verse is a
 * nested `Text` so it can take taps and a selection tint.
 */
export function ChapterText({
  sections,
  onTapVerse,
  selection = null,
  notedVerses = NO_VERSES,
  highlight = null,
  showChapterBreaks = false,
  testID,
}: Props) {
  const { colors } = useTheme();
  const t = useT();

  return (
    <View testID={testID}>
      {sections.map((section, sectionIndex) => {
        const previous = sections[sectionIndex - 1];
        const chapterBreak =
          showChapterBreaks && previous !== undefined && previous.chapter !== section.chapter;
        return (
          <Fragment key={sectionIndex}>
            {section.heading ? (
              <Text variant="bodyStrong" style={styles.heading}>
                {section.heading}
              </Text>
            ) : chapterBreak ? (
              <Text variant="label" color="mutedText" style={styles.heading}>
                {t("reader_chapter_label", { chapter: section.chapter })}
              </Text>
            ) : null}
            <Text variant="bodyRegular" color="textBody" style={styles.paragraph}>
              {section.verses.map((verse) => {
                const selected = inSpan(selection, verse);
                const highlighted = !selected && inSpan(highlight, verse);
                const noted = notedVerses.has(verse.number);
                return (
                  <Fragment key={`${verse.chapter}:${verse.number}`}>
                    <Text
                      testID={`reader.verse-${verse.number}`}
                      accessibilityRole={onTapVerse ? "button" : undefined}
                      accessibilityState={onTapVerse ? { selected } : undefined}
                      onPress={onTapVerse ? () => onTapVerse(verse.number) : undefined}
                      style={[
                        selected && { backgroundColor: colors.scriptureSelection },
                        highlighted && { backgroundColor: colors.scriptureHighlight },
                      ]}
                    >
                      <Text
                        variant="caption"
                        color={noted ? "link" : "mutedText"}
                        style={noted ? styles.notedNumber : undefined}
                      >
                        {verse.number}
                      </Text>{" "}
                      {verse.runs.map((run, runIndex) =>
                        run.wordsOfJesus ? (
                          <Text key={runIndex} variant="bodyRegular" color="scriptureWordsOfJesus">
                            {run.text}
                          </Text>
                        ) : (
                          run.text
                        )
                      )}
                    </Text>{" "}
                  </Fragment>
                );
              })}
            </Text>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: spacing.md, marginBottom: spacing.xs },
  // Scripture reads better with more leading than UI body copy.
  paragraph: { fontSize: 17, lineHeight: 28, marginBottom: spacing.sm },
  notedNumber: { textDecorationLine: "underline" },
});
