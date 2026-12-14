import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  getYearPage,
  isPickerMonthSelectable,
  isPickerYearSelectable,
  type MonthPickerBounds,
} from "@mybiblelog/shared";
import { radius, spacing, TOUCH_TARGET, useTheme } from "@/src/design";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Text } from "../atoms/Text";
import { BottomSheet } from "./BottomSheet";

type Props = {
  visible: boolean;
  /** Year of the month currently shown (e.g. 2026). */
  year: number;
  /** Month currently shown, 1-12. */
  month: number;
  bounds: MonthPickerBounds;
  onSelect: (year: number, month: number) => void;
  onClose: () => void;
};

const COLUMNS = 3;

const clampYear = (year: number, bounds: MonthPickerBounds) =>
  Math.min(Math.max(year, bounds.minYear), bounds.maxYear);

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type Cell = {
  key: string;
  label: string;
  accessibilityLabel?: string;
  testID: string;
  selected: boolean;
  current: boolean;
  disabled: boolean;
  onPress: () => void;
};

/**
 * Month/year jump picker for the Calendar. A grid in a bottom sheet rather than
 * the native date picker: `@react-native-community/datetimepicker` has no
 * month-only mode on either OS, and a thumb-reachable grid gets to a month
 * years back in about three taps (year → year page → month).
 */
export function MonthYearPickerSheet({ visible, year, month, bounds, onSelect, onClose }: Props) {
  const t = useT();
  const { locale } = useLocale();
  const { colors } = useTheme();

  const [mode, setMode] = useState<"months" | "years">("months");
  const [viewYear, setViewYear] = useState(() => clampYear(year, bounds));
  // Any year on the year-grid page being viewed; paging moves it by a page.
  const [pageYear, setPageYear] = useState(viewYear);

  // Reset to the shown month every time the sheet opens. Done during render
  // (not in an effect) so the first frame of the open animation is already right.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const start = clampYear(year, bounds);
      setMode("months");
      setViewYear(start);
      setPageYear(start);
    }
  }

  const yearPage = getYearPage(pageYear, bounds.maxYear);
  const firstPageYear = yearPage[0]!;
  const lastPageYear = yearPage[yearPage.length - 1]!;

  const canStepBack =
    mode === "months" ? viewYear > bounds.minYear : firstPageYear > bounds.minYear;
  const canStepForward =
    mode === "months" ? viewYear < bounds.maxYear : lastPageYear < bounds.maxYear;

  const stepBack = () => {
    if (mode === "months") setViewYear(viewYear - 1);
    else setPageYear(firstPageYear - 1);
  };
  const stepForward = () => {
    if (mode === "months") setViewYear(viewYear + 1);
    else setPageYear(lastPageYear + 1);
  };

  const cells: Cell[] =
    mode === "months"
      ? Array.from({ length: 12 }, (_, index) => {
          const m = index + 1;
          const date = new Date(viewYear, index, 1);
          const key = `${viewYear}-${String(m).padStart(2, "0")}`;
          return {
            key,
            label: date.toLocaleString(locale, { month: "short" }),
            accessibilityLabel: date.toLocaleString(locale, { month: "long", year: "numeric" }),
            testID: `calendar.month-picker.month.${key}`,
            selected: viewYear === year && m === month,
            current: viewYear === bounds.maxYear && m === bounds.maxMonth,
            disabled: !isPickerMonthSelectable(bounds, viewYear, m),
            onPress: () => onSelect(viewYear, m),
          };
        })
      : yearPage.map((y) => ({
          key: String(y),
          label: String(y),
          testID: `calendar.month-picker.year.${y}`,
          selected: y === viewYear,
          current: y === bounds.maxYear,
          disabled: !isPickerYearSelectable(bounds, y),
          onPress: () => {
            setViewYear(y);
            setMode("months");
          },
        }));

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View testID="calendar.month-picker" accessibilityLabel={t("calendar_choose_month")}>
        <View style={styles.nav}>
          <IconButton
            name="chevron-back"
            color="text"
            accessibilityLabel={
              mode === "months" ? t("calendar_prev_year") : t("calendar_prev_years")
            }
            testID="calendar.month-picker.prev"
            disabled={!canStepBack}
            onPress={stepBack}
          />
          {mode === "months" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${viewYear}. ${t("calendar_choose_year")}`}
              testID="calendar.month-picker.year-toggle"
              onPress={() => {
                setPageYear(viewYear);
                setMode("years");
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.heading, pressed && styles.pressed]}
            >
              <Text variant="heading">{viewYear}</Text>
              <Icon name="chevron-down" size={16} color="mutedText" />
            </Pressable>
          ) : (
            <View style={styles.heading}>
              <Text variant="heading" testID="calendar.month-picker.year-range">
                {firstPageYear}–{lastPageYear}
              </Text>
            </View>
          )}
          <IconButton
            name="chevron-forward"
            color="text"
            accessibilityLabel={
              mode === "months" ? t("calendar_next_year") : t("calendar_next_years")
            }
            testID="calendar.month-picker.next"
            disabled={!canStepForward}
            onPress={stepForward}
          />
        </View>

        <View style={styles.grid}>
          {chunk(cells, COLUMNS).map((row) => (
            <View key={row[0]!.key} style={styles.gridRow}>
              {row.map((cell) => (
                <Pressable
                  key={cell.key}
                  accessibilityRole="button"
                  accessibilityLabel={cell.accessibilityLabel ?? cell.label}
                  accessibilityState={{ selected: cell.selected, disabled: cell.disabled }}
                  testID={cell.testID}
                  disabled={cell.disabled}
                  onPress={cell.onPress}
                  style={({ pressed }) => [
                    styles.cell,
                    {
                      backgroundColor: cell.selected
                        ? colors.primary
                        : pressed
                          ? colors.surfaceMuted
                          : "transparent",
                    },
                    cell.disabled && styles.disabled,
                  ]}
                >
                  <Text
                    variant={cell.selected || cell.current ? "bodyStrong" : "body"}
                    color={cell.selected ? "onPrimary" : cell.current ? "primary" : "text"}
                    style={styles.cellLabel}
                  >
                    {cell.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing["2xs"],
    paddingHorizontal: spacing.sm,
    minHeight: TOUCH_TARGET,
  },
  pressed: { opacity: 0.6 },
  grid: { gap: spacing.xs },
  gridRow: { flexDirection: "row", gap: spacing.xs },
  cell: {
    flex: 1,
    minHeight: TOUCH_TARGET + spacing.xs,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  cellLabel: { textTransform: "capitalize" },
  disabled: { opacity: 0.35 },
});
