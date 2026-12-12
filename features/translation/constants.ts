/**
 * Languages the navbar's language button offers. Translation runs in the
 * visitor's browser (Chrome's built-in Translator API), so nothing here is
 * sent anywhere. Each language is shown by its own name.
 */

/** The language the site is written in. */
export const SOURCE_LANGUAGE = "en";

export const LANGUAGES = [
  { code: "fil", name: "Filipino", nativeName: "Filipino" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "zh", name: "Chinese (Simplified)", nativeName: "简体中文" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const isLanguageCode = (value: unknown): value is LanguageCode =>
  LANGUAGES.some((l) => l.code === value);

/** Where the visitor's chosen language is remembered (localStorage). */
export const LANGUAGE_STORAGE_KEY = "jcm-language";
