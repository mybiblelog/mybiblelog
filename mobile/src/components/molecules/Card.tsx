import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { radius, spacing, useScalePress, useTheme } from "@/src/design";
import { AnimatedPressable } from "../atoms/AnimatedPressable";

/**
 * Padding presets, mirroring web's card classes:
 *   "content"   — `.mbl-card__content`   (24)
 *   "list-item" — `.mbl-card--list-item` (8 / 16), for rows in a list
 *   "none"      — bare `.mbl-card`, for cards that group their own children
 */
export type CardPadding = "content" | "list-item" | "none";

/**
 * Surface tones:
 *   "neutral" — the default elevated content surface (web `.mbl-card` / `.mbl-box`)
 *   "note"    — flat outlined callout for static notes (web bare `.mbl-message`);
 *               no fill or shadow, so it can't be mistaken for a content card
 *   "info" / "success" — tinted callouts (web `.mbl-message--info` / `--success`)
 */
export type CardTone = "neutral" | "note" | "info" | "success";

type Props = {
  children: ReactNode;
  padding?: CardPadding;
  /**
   * Drop the resting shadow. For cards nested inside another surface, where a
   * second elevation reads as a rendering artifact rather than depth.
   */
  flat?: boolean;
  tone?: CardTone;
  /**
   * Ring the card in the link color (web's `--mbl-ring-selected`) — marks the item an open context menu
   * or pending confirmation acts on, so it stays identifiable behind the sheet.
   */
  active?: boolean;
  onPress?: () => void;
  /** Override the press animation — wide targets want less travel. */
  pressFeedback?: { scaleTo?: number; opacityTo?: number };
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Rounded elevated surface — the mobile counterpart of web's `.mbl-card`.
 *
 * Like web, a card is always an opaque elevated surface with a resting shadow;
 * there is no "flat variant" to opt into by default. In light mode
 * `surfaceElevated` equals `background`, so the shadow's 1px rim layer is doing
 * the work a border would — which is why `flat` is the exception, not the rule.
 */
export function Card({
  children,
  padding = "content",
  flat = false,
  tone = "neutral",
  active = false,
  onPress,
  pressFeedback,
  accessibilityLabel,
  testID,
  style,
}: Props) {
  const { colors, shadows } = useTheme();
  const press = useScalePress({ disabled: !onPress, ...pressFeedback });

  const toneStyle =
    tone === "info"
      ? { backgroundColor: colors.messageInfoBg, borderColor: colors.messageInfoBorder }
      : tone === "success"
        ? { backgroundColor: colors.messageSuccessBg, borderColor: colors.messageSuccessBorder }
        : tone === "note"
          ? { backgroundColor: "transparent", borderColor: colors.border }
          : { backgroundColor: colors.surfaceElevated };

  const base: StyleProp<ViewStyle> = [
    styles.card,
    padding === "content" && styles.paddingContent,
    padding === "list-item" && styles.paddingListItem,
    // Radius rides along with the themed background on purpose: on Android a
    // background-only style update drops a separately-registered borderRadius.
    { borderRadius: radius.card, ...toneStyle },
    tone !== "neutral" && styles.toned,
    // Callouts sit flat on the canvas, as web's .mbl-message does; only the
    // neutral content surface is elevated.
    !flat && tone === "neutral" && shadows.card,
    style,
  ];

  // An overlay rather than a border on the card itself, so toggling it never
  // shifts the content by the ring's width.
  const ring = active ? (
    <View
      pointerEvents="none"
      testID={testID ? `${testID}.active` : undefined}
      style={[styles.activeRing, { borderRadius: radius.card, borderColor: colors.link }]}
    />
  ) : null;

  if (!onPress) {
    return (
      <View testID={testID} style={base}>
        {children}
        {ring}
      </View>
    );
  }

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[base, press.animatedStyle]}
    >
      {children}
      {ring}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: { maxWidth: "100%", position: "relative" },
  paddingContent: { padding: spacing.xl },
  paddingListItem: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
  // Callouts carry a visible edge, as web's .mbl-message does.
  toned: { borderWidth: StyleSheet.hairlineWidth },
  activeRing: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderWidth: 2 },
});
