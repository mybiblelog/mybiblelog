import { useState } from "react";
import { formatLongDate } from "@/src/i18n/date";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { useIsAuthenticated } from "@/src/stores/auth";
import {
  userSettingsActions,
  useSettingsValue,
  useUserSettingsStore,
} from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";
import { InlineAlert } from "../molecules/InlineAlert";

/**
 * "Some of your reading is hidden" prompt after signing in to an account whose
 * tracker start date is later than entries logged on this device beforehand.
 *
 * The account's date may be a deliberate fresh start, so it is only moved back
 * if the user says so (web's CSV import asks the same question).
 */
export function TrackerStartOfferCard() {
  const t = useT();
  const { locale } = useLocale();
  const { showToast } = useToast();
  const isAuthenticated = useIsAuthenticated();
  const offer = useUserSettingsStore((s) => s.trackerStartOffer);
  const lookBackDate = useSettingsValue()?.lookBackDate;
  const [saving, setSaving] = useState(false);

  if (!isAuthenticated || !offer || !lookBackDate || offer >= lookBackDate) return null;

  const accept = () => {
    void (async () => {
      setSaving(true);
      const saved = await userSettingsActions.updateServerSettings({ lookBackDate: offer });
      setSaving(false);
      showToast(
        saved
          ? { type: "success", message: t("settings_saved_successfully") }
          : { type: "error", message: t("auth_generic_error") }
      );
    })();
  };

  return (
    <InlineAlert
      testID="today.tracker-start-offer"
      tone="info"
      icon="time-outline"
      iconColor="info"
      title={t("tracker_start_offer_title")}
      text={t("tracker_start_offer_text", { date: formatLongDate(offer, locale) })}
      ctaLabel={t("tracker_start_offer_accept")}
      onPressCta={accept}
      ctaDisabled={saving}
      secondaryCtaLabel={t("tracker_start_offer_keep")}
      onPressSecondaryCta={() => void userSettingsActions.dismissTrackerStartOffer()}
    />
  );
}
