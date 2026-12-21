import { useCallback } from "react";
import { bibleAppNames, bibleVersionNames, type ReadingLink } from "@mybiblelog/shared";
import { useT } from "@/src/i18n/LocaleProvider";
import type { TranslationKey } from "@/src/i18n";
import { getSettingsSnapshot } from "@/src/stores/userSettings";
import { useToast } from "@/src/toast/ToastProvider";
import { openPassageInBible } from "./openInBible";

const SUBSTITUTION_MESSAGES: Record<
  NonNullable<ReadingLink["substitution"]>["reason"],
  TranslationKey
> = {
  "version-unsupported": "reading_link_version_unsupported",
  "app-unavailable-on-platform": "reading_link_app_unavailable",
  "version-unavailable": "reading_link_version_unavailable",
};

/**
 * Opens a passage with the reader's saved app and translation, and says so
 * when that couldn't be done exactly: a toast names what opened instead, so a
 * translation is never swapped silently, and another reports a link that
 * opened nothing.
 */
export function useOpenPassageInBible(): (startVerseId: number, endVerseId: number) => void {
  const t = useT();
  const { showToast } = useToast();

  return useCallback(
    (startVerseId: number, endVerseId: number) => {
      void (async () => {
        const settings = getSettingsSnapshot();
        const link = await openPassageInBible(startVerseId, endVerseId, {
          preferredBibleApp: settings?.preferredBibleApp,
          preferredBibleVersion: settings?.preferredBibleVersion,
        });
        if (!link) {
          showToast({ type: "error", message: t("calendar_open_bible_failed") });
          return;
        }
        const { substitution } = link;
        if (
          !substitution ||
          (link.app === substitution.requestedApp && link.version === substitution.requestedVersion)
        ) {
          return;
        }
        // TECH-DEBT(legacy-unsupported-reading-pairs): only pairs saved before
        // the server checked them reach "version-unsupported".
        showToast({
          type: "info",
          prominent: true,
          message: t(SUBSTITUTION_MESSAGES[substitution.reason], {
            app: bibleAppNames[substitution.requestedApp],
            version: bibleVersionNames[substitution.requestedVersion],
            substitute: bibleAppNames[link.app],
            substitute_version: bibleVersionNames[link.version],
          }),
        });
      })();
    },
    [showToast, t]
  );
}
