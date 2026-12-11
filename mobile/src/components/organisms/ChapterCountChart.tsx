import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import {
  DEFAULT_CHART_DIMENSIONS,
  buildBarChartGeometry,
  computeDailyChapterSeries,
  computeWeeklyChapterSeries,
  type InsightsLogEntry,
} from "@mybiblelog/shared";
import { radius, spacing, useTheme } from "@/src/design";
import { Text } from "../atoms/Text";
import { SegmentedControl } from "../molecules/SegmentedControl";
import { formatLongDate } from "@/src/i18n/date";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { useIncludeDeuterocanonical } from "@/src/stores/userSettings";

const DAYS = 30;
const WEEKS = 12;
const { width, height, padLeft, padRight, padTop } = DEFAULT_CHART_DIMENSIONS;

type ChapterView = "daily" | "weekly";

const sum = (points: readonly { count: number }[]) => points.reduce((acc, p) => acc + p.count, 0);

function StatTile({ value, label, testID }: { value: string; label: string; testID: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { borderColor: colors.borderSoft }]} testID={testID}>
      <Text variant="heading">{value}</Text>
      <Text variant="caption" color="mutedText" style={styles.tileLabel}>
        {label}
      </Text>
    </View>
  );
}

export function ChapterCountChart({ entries }: { entries: InsightsLogEntry[] }) {
  const t = useT();
  const { locale } = useLocale();
  const { colors } = useTheme();
  const includeDeuterocanonical = useIncludeDeuterocanonical();
  const [view, setView] = useState<ChapterView>("daily");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const dailySeries = useMemo(
    () => computeDailyChapterSeries(entries, DAYS, undefined, { includeDeuterocanonical }),
    [entries, includeDeuterocanonical]
  );
  const weeklySeries = useMemo(
    () => computeWeeklyChapterSeries(entries, WEEKS, undefined, { includeDeuterocanonical }),
    [entries, includeDeuterocanonical]
  );

  const chartSeries = useMemo(
    () =>
      view === "daily"
        ? dailySeries.map((p) => ({ date: p.date, count: p.count }))
        : weeklySeries.map((p) => ({ date: p.weekStart, count: p.count })),
    [view, dailySeries, weeklySeries]
  );
  const geometry = useMemo(() => buildBarChartGeometry(chartSeries), [chartSeries]);

  const todayCount = dailySeries[dailySeries.length - 1]?.count ?? 0;
  const thisWeekCount = weeklySeries[weeklySeries.length - 1]?.count ?? 0;
  const average = view === "daily" ? sum(dailySeries) / DAYS : sum(weeklySeries) / WEEKS;
  const formatAverage = (n: number) =>
    (Math.round(n * 10) / 10).toLocaleString(locale, { maximumFractionDigits: 1 });

  // The tapped bar, or the most recent one until the reader taps.
  const selected = chartSeries[selectedIndex ?? chartSeries.length - 1];
  const selectedLabel = selected
    ? `${
        selected.count === 1
          ? t("insights_chapters_count_one", { count: 1 })
          : t("insights_chapters_count_other", { count: selected.count })
      } — ${
        view === "daily"
          ? formatLongDate(selected.date, locale)
          : t("insights_chapters_week_of", { date: formatLongDate(selected.date, locale) })
      }`
    : "";

  const firstLabel = chartSeries[0] ? formatLongDate(chartSeries[0].date, locale) : "";
  const lastLabel = chartSeries[chartSeries.length - 1]
    ? formatLongDate(chartSeries[chartSeries.length - 1]!.date, locale)
    : "";

  const changeView = (next: ChapterView) => {
    setView(next);
    setSelectedIndex(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.tiles}>
        <StatTile
          testID="insights.chapters-today"
          value={String(todayCount)}
          label={t("insights_chapters_today")}
        />
        <StatTile
          testID="insights.chapters-this-week"
          value={String(thisWeekCount)}
          label={t("insights_chapters_this_week")}
        />
        <StatTile
          testID="insights.chapters-average"
          value={formatAverage(average)}
          label={
            view === "daily"
              ? t("insights_chapters_daily_average", { count: DAYS })
              : t("insights_chapters_weekly_average", { count: WEEKS })
          }
        />
      </View>

      <SegmentedControl
        options={[
          {
            value: "daily",
            label: t("insights_chapters_view_daily"),
            testID: "insights.chapters-view-daily",
          },
          {
            value: "weekly",
            label: t("insights_chapters_view_weekly"),
            testID: "insights.chapters-view-weekly",
          },
        ]}
        value={view}
        onChange={changeView}
      />

      <Text variant="caption" color="mutedText" testID="insights.chapters-selected">
        {selectedLabel}
      </Text>

      <Svg
        testID="insights.chapters-chart"
        width="100%"
        height={220}
        viewBox={`0 0 ${width} ${height}`}
        accessibilityLabel={t(
          view === "daily"
            ? "insights_chapters_chart_label_daily"
            : "insights_chapters_chart_label_weekly"
        )}
      >
        {geometry.yTicks.map((tick, i) => (
          <Line
            key={`g-${i}`}
            x1={padLeft}
            y1={tick.y}
            x2={width - padRight}
            y2={tick.y}
            stroke={colors.border}
            strokeWidth={1}
          />
        ))}
        {geometry.yTicks.map((tick, i) => (
          <SvgText
            key={`t-${i}`}
            x={padLeft - 6}
            y={tick.y + 3}
            fontSize={11}
            fill={colors.mutedText}
            textAnchor="end"
          >
            {tick.value}
          </SvgText>
        ))}

        {geometry.bars.map((bar, i) => (
          <Rect
            key={`b-${bar.date}`}
            testID={`insights.chapters-bar-${i}`}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={2}
            fill={colors.success}
            opacity={selected && selected.date === bar.date ? 1 : 0.7}
          />
        ))}
        {/* Full-height transparent hit areas, so empty days can be tapped too. */}
        {geometry.bars.map((bar, i) => (
          <Rect
            key={`h-${bar.date}`}
            testID={`insights.chapters-hit-${i}`}
            x={bar.x}
            y={padTop}
            width={bar.width}
            height={geometry.baseY - padTop}
            fill="transparent"
            onPress={() => setSelectedIndex(i)}
          />
        ))}

        <SvgText
          x={padLeft}
          y={height - 4}
          fontSize={11}
          fill={colors.mutedText}
          textAnchor="start"
        >
          {firstLabel}
        </SvgText>
        <SvgText
          x={width - padRight}
          y={height - 4}
          fontSize={11}
          fill={colors.mutedText}
          textAnchor="end"
        >
          {lastLabel}
        </SvgText>
      </Svg>

      <Text variant="caption" color="mutedText">
        {t("insights_chapters_note")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  tiles: { flexDirection: "row", gap: spacing.xs },
  tile: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  tileLabel: { textAlign: "center" },
});
