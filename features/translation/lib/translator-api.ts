/**
 * The part of the browser's built-in Translator API this site uses
 * (desktop Chrome 138+). TypeScript's DOM types don't include it yet, so
 * it's typed here and read from `globalThis` instead of declared globally:
 * code has to check it exists anyway.
 * https://developer.chrome.com/docs/ai/translator-api
 */

export type Availability =
  "unavailable" | "downloadable" | "downloading" | "available";

export type LanguagePair = { sourceLanguage: string; targetLanguage: string };

export interface BrowserTranslator {
  translate(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  destroy(): void;
}

/** Fires `downloadprogress` events whose `loaded` goes from 0 to 1. */
export type CreateMonitor = EventTarget;

export interface TranslatorStatic {
  availability(pair: LanguagePair): Promise<Availability>;
  create(
    options: LanguagePair & {
      monitor?: (monitor: CreateMonitor) => void;
      signal?: AbortSignal;
    },
  ): Promise<BrowserTranslator>;
}

export interface BrowserDetector {
  detect(
    input: string,
  ): Promise<{ detectedLanguage: string; confidence: number }[]>;
}

export interface DetectorStatic {
  availability(): Promise<Availability>;
  create(): Promise<BrowserDetector>;
}

/** The browser's `LanguageDetector`, or undefined where it doesn't exist. */
export function getDetectorApi(): DetectorStatic | undefined {
  if (typeof globalThis === "undefined") return undefined;
  return (globalThis as { LanguageDetector?: DetectorStatic }).LanguageDetector;
}

/** The browser's `Translator`, or undefined where it doesn't exist. */
export function getTranslatorApi(): TranslatorStatic | undefined {
  if (typeof globalThis === "undefined") return undefined;
  return (globalThis as { Translator?: TranslatorStatic }).Translator;
}
