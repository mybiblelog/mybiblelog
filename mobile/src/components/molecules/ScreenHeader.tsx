import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";
import { spacing, TOUCH_TARGET } from "@/src/design";
import { useT } from "@/src/i18n/LocaleProvider";
import { Icon, IconButton, Text } from "../atoms";

export type ScreenHeaderProps = {
  /** The screen's one top-level heading. */
  title: string;
  /**
   * Optional small line above the title (e.g. a year above a month name).
   * When set, the title itself shrinks so the combined block stays roughly
   * the height of a single-line title elsewhere.
   */
  eyebrow?: string;
  /** Optional orienting line under the title (e.g. Today's date). */
  subtitle?: string;
  /** Renders the leading back chevron. */
  back?: boolean;
  /** Overrides the chevron's default `router.back()`. */
  onBack?: () => void;
  /**
   * Makes the eyebrow+title block a button (with a trailing chevron), e.g. to
   * open a month/year picker from the Calendar's month heading.
   */
  onPressTitle?: () => void;
  /** Screen-reader label for the pressable title; defaults to the title text. */
  titleAccessibilityLabel?: string;
  /** Trailing actions — buttons, a spinner, month nav. */
  right?: ReactNode;
  /**
   * Adds the page gutter + top gap. Pass this when the header is *not* already
   * inside a `<Screen padded>` — e.g. above a screen's own ScrollView, or as a
   * list's `ListHeaderComponent`.
   */
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The single definition of a screen's top-level heading.
 *
 * Every screen renders its title in content through this component — including
 * screens pushed onto a stack, which hide the native header and take the back
 * chevron here instead. That keeps one heading size (`typography.title`) app-wide
 * rather than mixing it with React Navigation's much smaller native title.
 */
export function ScreenHeader({
  title,
  eyebrow,
  subtitle,
  back = false,
  onBack,
  onPressTitle,
  titleAccessibilityLabel,
  right,
  padded = false,
  style,
}: ScreenHeaderProps) {
  const t = useT();

  const titleText = (
    <Text
      variant="title"
      numberOfLines={1}
      style={[styles.titleText, eyebrow ? styles.titleShrunk : undefined]}
    >
      {title}
    </Text>
  );

  const titleBlock = (
    <>
      {eyebrow ? (
        <Text variant="label" color="mutedText" numberOfLines={1} style={styles.eyebrow}>
          {eyebrow}
        </Text>
      ) : null}
      {onPressTitle ? (
        <View style={styles.pressableTitleRow}>
          {titleText}
          <Icon name="chevron-down" size={eyebrow ? 16 : 20} color="mutedText" />
        </View>
      ) : (
        titleText
      )}
    </>
  );

  return (
    <View style={[padded && styles.padded, style]}>
      <View style={styles.row}>
        {back ? (
          <IconButton
            name="chevron-back"
            color="text"
            accessibilityLabel={t("back")}
            testID="screen-header.back"
            onPress={onBack ?? (() => router.back())}
            // The 44pt touch box is wider than the glyph, so pull it left to keep
            // the chevron optically on the page gutter.
            style={styles.back}
          />
        ) : null}

        <View style={styles.titleWrap}>
          {onPressTitle ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                titleAccessibilityLabel ?? (eyebrow ? `${title} ${eyebrow}` : title)
              }
              testID="screen-header.title"
              onPress={onPressTitle}
              hitSlop={8}
              style={({ pressed }) => [styles.pressableTitle, pressed && styles.pressed]}
            >
              {titleBlock}
            </Pressable>
          ) : (
            titleBlock
          )}
          {subtitle ? (
            <Text variant="subtitle" color="mutedText" style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.trailing}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  // Always rendered — even with no `right` — so the row's height is driven
  // by one fixed-size box on every screen. Controls passed as `right` (e.g.
  // Button) only *floor* their height at TOUCH_TARGET and can render a touch
  // taller once padding/border are added, which nudged the title down a
  // couple points on screens with a button versus screens without one.
  trailing: {
    height: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  padded: {
    paddingHorizontal: spacing.pageGutter,
    paddingTop: spacing.pageTop,
  },
  back: {
    marginLeft: -spacing.sm,
    marginRight: -spacing.xs,
  },
  titleWrap: { flex: 1 },
  // Sums to 34 — the single-line title's own line-height — so a stacked
  // eyebrow+title block takes up the same space and the row's height stays
  // governed by `trailing`, unchanged from screens with a plain title.
  eyebrow: { fontSize: 12, lineHeight: 14 },
  titleShrunk: { fontSize: 20, lineHeight: 20 },
  // Lets a long localized month name truncate instead of pushing the chevron
  // (and the trailing nav) out of the row.
  titleText: { flexShrink: 1 },
  pressableTitle: { alignSelf: "flex-start", maxWidth: "100%" },
  pressableTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing["3xs"] },
  pressed: { opacity: 0.6 },
  subtitle: { marginTop: spacing["3xs"] },
});
