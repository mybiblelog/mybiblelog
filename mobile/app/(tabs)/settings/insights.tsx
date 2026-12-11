import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import {
  ActivityHeatmap,
  BookFrequencyChart,
  BookRecencyList,
  ChapterCountChart,
  DailyVersesChart,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
} from "@/src/components";
import { spacing } from "@/src/design";
import { useT } from "@/src/i18n/LocaleProvider";
import { useLogEntryList } from "@/src/stores/logEntries";

type InsightsView = "activity" | "books" | "frequency" | "trend" | "chapters";

export default function Insights() {
  const t = useT();
  const entries = useLogEntryList();
  const [view, setView] = useState<InsightsView>("activity");

  return (
    <Screen testID="screen.settings.insights">
      <ScreenHeader padded back title={t("insights_title")} />
      <ScrollView contentContainerStyle={styles.content}>
        <SegmentedControl
          options={[
            {
              value: "activity",
              label: t("insights_tab_activity"),
              testID: "insights.tab-activity",
            },
            { value: "books", label: t("insights_tab_books"), testID: "insights.tab-books" },
            {
              value: "frequency",
              label: t("insights_tab_frequency"),
              testID: "insights.tab-frequency",
            },
            { value: "trend", label: t("insights_tab_trend"), testID: "insights.tab-trend" },
            {
              value: "chapters",
              label: t("insights_tab_chapters"),
              testID: "insights.tab-chapters",
            },
          ]}
          value={view}
          onChange={setView}
        />

        {entries === null ? (
          <Text variant="body" color="mutedText">
            {t("insights_loading")}
          </Text>
        ) : (
          <>
            {view === "activity" && (
              <>
                <Text variant="caption" color="mutedText">
                  {t("insights_description_activity")}
                </Text>
                <ActivityHeatmap entries={entries} />
              </>
            )}
            {view === "books" && (
              <>
                <Text variant="caption" color="mutedText">
                  {t("insights_description_books")}
                </Text>
                <BookRecencyList entries={entries} />
              </>
            )}
            {view === "frequency" && (
              <>
                <Text variant="caption" color="mutedText">
                  {t("insights_description_frequency")}
                </Text>
                <BookFrequencyChart entries={entries} />
              </>
            )}
            {view === "trend" && (
              <>
                <Text variant="caption" color="mutedText">
                  {t("insights_description_trend")}
                </Text>
                <DailyVersesChart entries={entries} />
              </>
            )}
            {view === "chapters" && (
              <>
                <Text variant="caption" color="mutedText">
                  {t("insights_description_chapters")}
                </Text>
                <ChapterCountChart entries={entries} />
              </>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.pageGutter,
    paddingBottom: spacing.listBottom,
    gap: spacing.sm,
  },
});
