import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  bibleApps,
  bibleAppNames,
  bibleVersionNames,
  getSupportedVersions,
  isBibleAppKey,
  isVersionSupportedByApp,
  type BibleApp,
  type BibleVersion,
} from "@mybiblelog/shared";
import { spacing } from "@/src/design";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { getBibleVersionSections } from "@/src/settings/bibleVersionOptions";
import { Text } from "../atoms/Text";
import { SelectRow } from "../molecules/SelectRow";
import { SelectSheet } from "./SelectSheet";

/**
 * Picks the reading app first, then a translation from those it offers, so
 * only pairs that open as chosen can be saved. Apps that open a single
 * edition, or take the translation from inside the app, have no translation
 * to pick: the field is hidden and the saved translation is kept as it is.
 * Mirrors web's `ReadingAppPicker.vue`.
 */
export function ReadingAppPicker({
  app,
  version,
  onChangeApp,
  onChangeVersion,
  testIDPrefix,
}: {
  app: string;
  version: string;
  onChangeApp: (app: string) => void;
  onChangeVersion: (version: string) => void;
  testIDPrefix: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [appOpen, setAppOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);

  const appKey = isBibleAppKey(app) ? app : null;
  const definition = appKey ? bibleApps[appKey] : null;
  const versionOffered = isVersionSupportedByApp(app, version);

  const appOptions = useMemo(
    () =>
      (Object.keys(bibleApps) as BibleApp[]).map((key) => {
        const def = bibleApps[key];
        const detail =
          def.versionMode === "fixed"
            ? t("reading_app_fixed_edition", { edition: def.fixedEditionName })
            : def.versionMode === "in-app"
              ? t("reading_app_in_app")
              : t("reading_app_translation_count", { count: getSupportedVersions(key).length });
        return { value: key, label: `${bibleAppNames[key]} · ${detail}` };
      }),
    [t]
  );

  const versionSections = useMemo(
    () => getBibleVersionSections(locale, appKey ?? undefined),
    [locale, appKey]
  );

  const appNote =
    definition?.versionMode === "fixed"
      ? t("reading_app_fixed_note", {
          app: bibleAppNames[appKey!],
          edition: definition.fixedEditionName,
        })
      : definition?.versionMode === "in-app"
        ? t("reading_app_in_app_note", { app: bibleAppNames[appKey!] })
        : null;

  return (
    <View style={styles.picker}>
      <Text variant="label" color="mutedText">
        {t("reading_app_label")}
      </Text>
      <SelectRow
        value={appKey ? bibleAppNames[appKey] : null}
        placeholder={t("settings_select_option")}
        onPress={() => setAppOpen(true)}
        testID={`${testIDPrefix}.app-select`}
      />
      {appNote ? (
        <Text variant="caption" color="mutedText" testID={`${testIDPrefix}.app-note`}>
          {appNote}
        </Text>
      ) : null}

      {!definition || definition.versionMode === "selectable" ? (
        <>
          <Text variant="label" color="mutedText" style={styles.versionLabel}>
            {t("reading_version_label")}
          </Text>
          <SelectRow
            value={versionOffered ? bibleVersionNames[version as BibleVersion] : null}
            placeholder={t("settings_select_option")}
            onPress={() => setVersionOpen(true)}
            disabled={!appKey}
            testID={`${testIDPrefix}.version-select`}
          />
          {appKey && version && !versionOffered ? (
            <Text
              variant="caption"
              color="destructive"
              testID={`${testIDPrefix}.version-not-offered`}
            >
              {t("reading_version_not_offered", {
                app: bibleAppNames[appKey],
                version: bibleVersionNames[version as BibleVersion] ?? version,
              })}
            </Text>
          ) : null}
        </>
      ) : null}
      <Text variant="caption" color="mutedText">
        {t("reading_deuterocanonical_note")}
      </Text>

      <SelectSheet
        visible={appOpen}
        title={t("reading_app_label")}
        options={appOptions}
        selectedValue={appKey}
        onSelect={(v) => onChangeApp(String(v))}
        onClose={() => setAppOpen(false)}
        optionTestIDPrefix={`${testIDPrefix}.app-option`}
      />
      <SelectSheet
        visible={versionOpen}
        title={t("reading_version_label")}
        sections={versionSections}
        selectedValue={versionOffered ? version : null}
        onSelect={(v) => onChangeVersion(String(v))}
        onClose={() => setVersionOpen(false)}
        optionTestIDPrefix={`${testIDPrefix}.version-option`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: spacing.sm },
  versionLabel: { marginTop: spacing.sm },
});
