import { ALL_API_ERROR_CODES } from "@mybiblelog/shared";
import { API_ERROR_MESSAGE_KEYS, GENERIC_API_ERROR_CODES } from "./translateApiError";
import { i18n, mobileLocales } from "./index";

describe("API error message parity", () => {
  it.each([...ALL_API_ERROR_CODES])("API code %s is mapped or deliberately generic", (code) => {
    const mapped = code in API_ERROR_MESSAGE_KEYS;
    const generic = GENERIC_API_ERROR_CODES.includes(code);
    expect({ code, mappedOrGeneric: mapped !== generic }).toEqual({ code, mappedOrGeneric: true });
  });

  it.each([...mobileLocales])("every mapped key exists in the %s table", (locale) => {
    const table = i18n.translations[locale] as Record<string, string>;
    const missing = Object.values(API_ERROR_MESSAGE_KEYS).filter((key) => !table[key]);
    expect(missing).toEqual([]);
  });
});
