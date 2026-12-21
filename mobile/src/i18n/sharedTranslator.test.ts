// Read the English catalog straight from shared/i18n: jest cannot run the
// shared loader's dynamic import().
import errors from "../../../shared/i18n/locales/en/errors.json";
import reading from "../../../shared/i18n/locales/en/reading.json";
import { SHARED_TO_MOBILE_KEYS, createMobileTranslator } from "./sharedTranslator";
import { i18n } from "./index";

const lookup = (tree: unknown, dotted: string): unknown =>
  dotted
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined,
      tree
    );

describe("createMobileTranslator", () => {
  it("maps shared keys to mobile keys and passes params through", () => {
    const t = jest.fn(
      (key: string, params?: Record<string, unknown>) => `${key}:${JSON.stringify(params ?? {})}`
    );
    const translator = createMobileTranslator(t, "de");
    expect(translator.locale).toBe("de");
    expect(translator.t("errors.api_error.not_found")).toBe("api_error_not_found:{}");
    expect(
      translator.t("reading.reading_suggestion.date_you_read_passage", { passage: "Gen 1" })
    ).toBe('reading_suggestion_date_you_read_passage:{"passage":"Gen 1"}');
  });

  it("reports unmapped keys as missing and returns them unchanged", () => {
    const translator = createMobileTranslator(jest.fn(), "en");
    expect(translator.te?.("errors.api_error.admin_cannot_delete_own_account")).toBe(false);
    expect(translator.t("errors.api_error.admin_cannot_delete_own_account")).toBe(
      "errors.api_error.admin_cannot_delete_own_account"
    );
  });

  it("only maps keys that exist in shared/i18n and in the mobile tables", () => {
    const shared = { errors, reading };
    const clientOnly = ["errors.api_error.network_error"];
    for (const [sharedKey, mobileKey] of Object.entries(SHARED_TO_MOBILE_KEYS)) {
      if (!clientOnly.includes(sharedKey)) {
        expect({ sharedKey, found: typeof lookup(shared, sharedKey) }).toEqual({
          sharedKey,
          found: "string",
        });
      }
      expect(i18n.translations.en?.[mobileKey]).toBeTruthy();
    }
  });
});
