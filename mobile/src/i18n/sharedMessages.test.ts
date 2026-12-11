import { i18n, mobileLocales } from "./index";
import { icuToI18nJs, sharedMessages } from "./sharedMessages";

describe("icuToI18nJs", () => {
  it("converts plain ICU arguments to i18n-js placeholders", () => {
    expect(icuToI18nJs("Please check {email} to verify")).toBe("Please check %{email} to verify");
    expect(icuToI18nJs("{display_date} you read {passage}")).toBe(
      "%{display_date} you read %{passage}"
    );
  });

  it("unescapes doubled apostrophes", () => {
    expect(icuToI18nJs("l''{name}")).toBe("l'%{name}");
  });

  it("refuses plurals and quoted syntax it can't express", () => {
    expect(() => icuToI18nJs("{count, plural, one {a} other {b}}")).toThrow(/plain/);
    expect(() => icuToI18nJs("'{literal}'")).toThrow(/plain/);
  });
});

describe("shared messages in the mobile tables", () => {
  it.each([...mobileLocales])("%s has every shared message", (locale) => {
    const table = i18n.translations[locale] as Record<string, string>;
    for (const [key, value] of Object.entries(sharedMessages[locale])) {
      expect({ key, value: table[key] }).toEqual({ key, value });
    }
  });

  it("interpolates shared messages with i18n-js", () => {
    expect(i18n.t("api_error_min_length", { locale: "en", minlength: 8 })).toBe(
      "Must be 8 or more characters"
    );
    expect(
      i18n.t("reading_suggestion_date_you_read_passage", {
        locale: "en",
        display_date: "Yesterday",
        passage: "Gen 1",
      })
    ).toBe("Yesterday you read Gen 1");
  });

  it("keeps the client-only network error in the mobile tables", () => {
    expect(i18n.t("api_error_network_error", { locale: "en" })).toMatch(/reach the server/);
  });
});
