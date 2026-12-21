import { useEffect, useState, type ReactNode } from "react";
import { useIsAuthenticated } from "@/src/stores/auth";
import {
  Button,
  DailyReminderSection,
  InputField,
  ReadingAppPicker,
  Screen,
  ScreenHeader,
  SelectRow,
  SelectSheet,
  Spinner,
  Text,
} from "@/src/components";
import { spacing } from "@/src/design";
import { useT } from "@/src/i18n/LocaleProvider";
import { DAILY_GOAL_RANGE } from "@/src/settings/dailyGoalRange";
import type { LocalUserSettings } from "@/src/settings/userSettingsStorage";
import {
  userSettingsActions,
  useSettingsValue,
  useUserSettingsStore,
} from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";
import { getDefaultBibleApp, isVersionSupportedByApp } from "@mybiblelog/shared";
import { Platform, ScrollView, StyleSheet, View } from "react-native";

/**
 * Reading settings are edited as drafts and only written when the user presses
 * that setting's Save — typing or picking an option changes nothing on the
 * device or the server, so a half-finished edit can't become the saved value.
 */

type SettingField =
  | "includeDeuterocanonical"
  | "dailyVerseCountGoal"
  | "lookBackDate"
  | "preferredBibleVersion"
  | "preferredBibleApp";

type Canon = "common" | "deuterocanonical";

/** Every editable setting as a string, so drafts compare in one stable form. */
type Drafts = Record<SettingField, string>;

const MIN_DAILY_GOAL = DAILY_GOAL_RANGE.min;
const MAX_DAILY_GOAL = DAILY_GOAL_RANGE.max;

function toDrafts(settings: LocalUserSettings): Drafts {
  return {
    includeDeuterocanonical: (settings.includeDeuterocanonical
      ? "deuterocanonical"
      : "common") satisfies Canon,
    dailyVerseCountGoal: String(settings.dailyVerseCountGoal),
    lookBackDate: settings.lookBackDate,
    preferredBibleVersion: settings.preferredBibleVersion,
    // Before the reader picks an app, show the one this device opens by default.
    preferredBibleApp:
      settings.preferredBibleApp ||
      getDefaultBibleApp(
        Platform.OS === "android" ? "android" : "ios",
        settings.preferredBibleVersion
      ),
  };
}

/** A YYYY-MM-DD string that names a real calendar day (rejects e.g. 2026-02-30). */
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export default function ReadingSettings() {
  const t = useT();
  const settings = useSettingsValue();

  // The form only mounts once settings exist, so every draft starts out holding
  // the saved value instead of adopting it a render later.
  if (settings === null) {
    return (
      <Screen>
        <ScreenHeader padded back title={t("settings_section_reading")} />
        <Spinner center />
      </Screen>
    );
  }
  return <ReadingSettingsForm settings={settings} />;
}

function ReadingSettingsForm({ settings }: { settings: LocalUserSettings }) {
  const t = useT();
  const isAuthenticated = useIsAuthenticated();
  const { setLocalSettings, setLocalSettingsWithPendingSync, updateServerSettings } =
    userSettingsActions;
  const { showToast } = useToast();

  const [canonOpen, setCanonOpen] = useState(false);
  const [savingField, setSavingField] = useState<SettingField | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SettingField, string>>>({});

  const saved = toDrafts(settings);
  const [drafts, setDrafts] = useState(saved);

  // Settings can also change from outside this screen — a background refresh
  // from the server, or the store reloading after sign-in. Adopt such a change
  // only where the draft still matches what the store held before it, so an
  // edit in progress is never overwritten underneath the user.
  useEffect(
    () =>
      useUserSettingsStore.subscribe((state, prevState) => {
        if (state.state.status !== "ready" || prevState.state.status !== "ready") return;
        const next = toDrafts(state.state.settings);
        const before = toDrafts(prevState.state.settings);
        setDrafts((current) => {
          const merged = { ...current };
          let changed = false;
          for (const field of Object.keys(next) as SettingField[]) {
            if (next[field] !== before[field] && current[field] === before[field]) {
              merged[field] = next[field];
              changed = true;
            }
          }
          return changed ? merged : current;
        });
      }),
    []
  );

  const canonOptions: { value: Canon; label: string }[] = [
    { value: "common", label: t("settings_reading_canon_common") },
    { value: "deuterocanonical", label: t("settings_reading_canon_deuterocanonical") },
  ];
  const canonLabel = canonOptions.find((o) => o.value === drafts.includeDeuterocanonical)?.label;

  function setFieldError(field: SettingField, message: string | undefined) {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }

  /** Stage an edit. Nothing leaves the screen until the field's Save is pressed. */
  function setDraft(field: SettingField, value: string) {
    setDrafts((prev) => ({ ...prev, [field]: value }));
    setFieldError(field, undefined);
  }

  /**
   * Persist one setting. Server-backed fields go to the API when possible and
   * fall back to device storage when offline or the request fails. Signed out,
   * they are also staged, so the next sign-in doesn't replace them.
   */
  async function commit(
    field: SettingField,
    patch: Partial<LocalUserSettings>,
    { syncToServer }: { syncToServer: boolean }
  ) {
    setFieldError(field, undefined);
    setSavingField(field);
    try {
      if (syncToServer && isAuthenticated) {
        const ok = await updateServerSettings(patch);
        if (ok) {
          showToast({ type: "success", message: t("settings_saved_successfully") });
          return;
        }
      }
      if (syncToServer && !isAuthenticated) await setLocalSettingsWithPendingSync(patch);
      else await setLocalSettings(patch);
      showToast({ type: "success", message: t("settings_saved_successfully") });
    } finally {
      setSavingField(null);
    }
  }

  async function saveCanon() {
    await commit(
      "includeDeuterocanonical",
      { includeDeuterocanonical: drafts.includeDeuterocanonical === "deuterocanonical" },
      { syncToServer: true }
    );
  }

  async function saveDailyGoal() {
    const value = Number(drafts.dailyVerseCountGoal.trim());
    if (!Number.isInteger(value) || value < MIN_DAILY_GOAL || value > MAX_DAILY_GOAL) {
      setFieldError("dailyVerseCountGoal", t("settings_reading_daily_goal_invalid"));
      return;
    }
    await commit("dailyVerseCountGoal", { dailyVerseCountGoal: value }, { syncToServer: true });
  }

  async function saveLookBackDate() {
    const value = drafts.lookBackDate.trim();
    if (!isValidIsoDate(value)) {
      setFieldError("lookBackDate", t("settings_reading_look_back_date_invalid"));
      return;
    }
    await commit("lookBackDate", { lookBackDate: value }, { syncToServer: true });
  }

  /** The app and translation are saved together, so a pair the app can't open is never stored. */
  async function saveReadingLinks() {
    const { preferredBibleApp, preferredBibleVersion } = drafts;
    if (!isVersionSupportedByApp(preferredBibleApp, preferredBibleVersion)) {
      setFieldError("preferredBibleApp", t("settings_save_invalid"));
      return;
    }
    await commit(
      "preferredBibleApp",
      { preferredBibleApp, preferredBibleVersion },
      { syncToServer: true }
    );
  }

  return (
    <Screen testID="screen.settings.reading">
      <ScreenHeader padded back title={t("settings_section_reading")} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SettingSection
          title={t("settings_reading_canon_title")}
          dirty={drafts.includeDeuterocanonical !== saved.includeDeuterocanonical}
          saving={savingField === "includeDeuterocanonical"}
          onSave={() => void saveCanon()}
          onDiscard={() => setDraft("includeDeuterocanonical", saved.includeDeuterocanonical)}
          testIDPrefix="settings-reading.canon"
        >
          <SelectRow
            value={canonLabel}
            placeholder={t("settings_select_option")}
            onPress={() => setCanonOpen(true)}
            testID="settings-reading.canon-select"
          />
          <Text variant="caption" color="mutedText">
            {t("settings_reading_canon_info")}
          </Text>
        </SettingSection>

        <SettingSection
          title={t("settings_reading_daily_goal_title")}
          dirty={drafts.dailyVerseCountGoal !== saved.dailyVerseCountGoal}
          saving={savingField === "dailyVerseCountGoal"}
          onSave={() => void saveDailyGoal()}
          onDiscard={() => setDraft("dailyVerseCountGoal", saved.dailyVerseCountGoal)}
          testIDPrefix="settings-reading.daily-goal"
        >
          <InputField
            value={drafts.dailyVerseCountGoal}
            onChangeText={(text) => setDraft("dailyVerseCountGoal", text)}
            error={errors.dailyVerseCountGoal}
            returnKeyType="done"
            keyboardType="number-pad"
            placeholder="86"
            testID="settings-reading.daily-goal-input"
          />
        </SettingSection>

        <SettingSection
          title={t("settings_reading_look_back_date_title")}
          dirty={drafts.lookBackDate !== saved.lookBackDate}
          saving={savingField === "lookBackDate"}
          onSave={() => void saveLookBackDate()}
          onDiscard={() => setDraft("lookBackDate", saved.lookBackDate)}
          testIDPrefix="settings-reading.look-back-date"
        >
          <InputField
            value={drafts.lookBackDate}
            onChangeText={(text) => setDraft("lookBackDate", text)}
            error={errors.lookBackDate}
            returnKeyType="done"
            placeholder="YYYY-MM-DD"
            testID="settings-reading.look-back-date-input"
          />
        </SettingSection>

        <SettingSection
          title={t("settings_reading_links_title")}
          dirty={
            drafts.preferredBibleApp !== saved.preferredBibleApp ||
            drafts.preferredBibleVersion !== saved.preferredBibleVersion
          }
          saving={savingField === "preferredBibleApp"}
          onSave={() => void saveReadingLinks()}
          onDiscard={() => {
            setDraft("preferredBibleApp", saved.preferredBibleApp);
            setDraft("preferredBibleVersion", saved.preferredBibleVersion);
          }}
          testIDPrefix="settings-reading.reading-links"
          error={errors.preferredBibleApp}
        >
          <Text variant="caption" color="mutedText">
            {t("settings_reading_links_info")}
          </Text>
          <ReadingAppPicker
            app={drafts.preferredBibleApp}
            version={drafts.preferredBibleVersion}
            onChangeApp={(v) => setDraft("preferredBibleApp", v)}
            onChangeVersion={(v) => setDraft("preferredBibleVersion", v)}
            testIDPrefix="settings-reading"
          />
        </SettingSection>

        <DailyReminderSection />

        {!isAuthenticated && (
          <Text variant="caption" color="mutedText" style={styles.help}>
            {t("settings_reading_local_only_notice")}
          </Text>
        )}
      </ScrollView>

      <SelectSheet
        visible={canonOpen}
        title={t("settings_reading_canon_title")}
        options={canonOptions}
        selectedValue={drafts.includeDeuterocanonical}
        onSelect={(v) => setDraft("includeDeuterocanonical", String(v))}
        onClose={() => setCanonOpen(false)}
        optionTestIDPrefix="settings-reading.canon-option"
      />
    </Screen>
  );
}

/**
 * One setting: its label, its control, and an explicit Save. Save stays
 * disabled until the draft differs from what's stored and Discard only appears
 * while there is something to discard, so the section itself shows whether the
 * value on screen is the saved one.
 */
function SettingSection({
  title,
  dirty,
  saving,
  onSave,
  onDiscard,
  testIDPrefix,
  error,
  children,
}: {
  title: string;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  testIDPrefix: string;
  error?: string;
  children: ReactNode;
}) {
  const t = useT();

  return (
    <View style={styles.section}>
      <Text variant="label" color="mutedText">
        {title}
      </Text>
      {children}
      {!!error && (
        <Text variant="caption" color="destructive">
          {error}
        </Text>
      )}
      <View style={styles.actions}>
        <Button
          label={t("save")}
          size="sm"
          testID={`${testIDPrefix}-save`}
          disabled={!dirty}
          loading={saving}
          onPress={onSave}
        />
        {dirty && !saving ? (
          <Button
            label={t("discard")}
            size="sm"
            variant="ghost"
            testID={`${testIDPrefix}-discard`}
            onPress={onDiscard}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.pageGutter, paddingBottom: spacing.listBottom },
  section: { gap: spacing.xs, marginTop: spacing.md },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  help: { marginTop: spacing.md },
});
