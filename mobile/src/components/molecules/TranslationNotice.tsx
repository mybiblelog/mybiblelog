import {
  bibleAppNames,
  bibleVersionNames,
  isBibleVersionKey,
  type PassageTranslation,
} from "@mybiblelog/shared";
import { StyleSheet } from "react-native";
import { openPassageInBible } from "@/src/bible/openInBible";
import { useT } from "@/src/i18n/LocaleProvider";
import { useSettingsValue } from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";
import { Text } from "../atoms/Text";

type Props = {
  translation: PassageTranslation;
  /** The range "Open in <app>" opens; omitted, there is no link. */
  range?: { startVerseId: number; endVerseId: number };
};

/**
 * Names the translation shown (web `ReaderTranslationNotice.vue`). When the
 * API served a stand-in for the reader's version, it says so and offers their
 * Bible app, which has the version they chose.
 */
export function TranslationNotice({ translation, range }: Props) {
  const t = useT();
  const settings = useSettingsValue();
  const { showToast } = useToast();

  const requested = translation.requestedVersion;
  const versionName = isBibleVersionKey(requested) ? bibleVersionNames[requested] : requested;
  const appName = settings
    ? (bibleAppNames[settings.preferredBibleApp as keyof typeof bibleAppNames] ?? "")
    : "";

  const openInApp = () => {
    if (!range) return;
    void (async () => {
      const ok = await openPassageInBible(range.startVerseId, range.endVerseId, {
        preferredBibleApp: settings?.preferredBibleApp,
        preferredBibleVersion: settings?.preferredBibleVersion,
      });
      if (!ok) showToast({ type: "error", message: t("calendar_open_bible_failed") });
    })();
  };

  return (
    <Text variant="caption" color="mutedText" testID="reader.translation-notice">
      {translation.isSubstitute
        ? t("reader_substitute", { version: versionName, name: translation.name })
        : translation.name}
      {range && appName ? (
        <>
          {"  "}
          <Text
            variant="caption"
            color="link"
            accessibilityRole="link"
            style={styles.link}
            onPress={openInApp}
          >
            {t("reader_open_in_app", { app: appName })}
          </Text>
        </>
      ) : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
});
