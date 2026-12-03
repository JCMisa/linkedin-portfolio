import { SOURCE_LANGUAGE, type LanguageCode } from "../constants";
import { getTranslatorApi, type Availability } from "./translator-api";

/** Whether this browser has a built-in translator at all. */
export const isTranslationSupported = () => getTranslatorApi() !== undefined;

/**
 * Whether English → `target` can be translated here: "available" now,
 * after a download, or not at all ("unsupported" when the browser has no
 * Translator API).
 */
export async function translationAvailability(
  target: LanguageCode,
): Promise<Availability | "unsupported"> {
  const api = getTranslatorApi();
  if (!api) return "unsupported";
  try {
    return await api.availability({
      sourceLanguage: SOURCE_LANGUAGE,
      targetLanguage: target,
    });
  } catch {
    return "unavailable";
  }
}

export type TextTranslator = (text: string) => Promise<string>;

// One translator and one cache per language pair for the life of the tab, so
// switching back and forth or navigating never translates a string twice
const translators = new Map<string, Promise<TextTranslator>>();

/**
 * A function that translates one string into `target` (from English unless
 * `source` says otherwise), with a cache. Downloads the language model first
 * when needed: that needs a click (user activation), so call it from one
 * unless the pair is already "available". `onProgress` gets 0–1 while
 * downloading.
 */
export function getTextTranslator(
  target: string,
  onProgress?: (loaded: number) => void,
  source: string = SOURCE_LANGUAGE,
): Promise<TextTranslator> {
  const pair = `${source}>${target}`;
  const existing = translators.get(pair);
  if (existing) return existing;

  const created = (async () => {
    const api = getTranslatorApi();
    if (!api) throw new Error("This browser has no built-in translator.");
    const translator = await api.create({
      sourceLanguage: source,
      targetLanguage: target,
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) =>
          onProgress?.((event as ProgressEvent).loaded),
        );
      },
    });
    const cache = new Map<string, Promise<string>>();
    return (text: string) => {
      let result = cache.get(text);
      if (!result) {
        result = translator.translate(text);
        // A failed call shouldn't stick: try again next time
        result.catch(() => cache.delete(text));
        cache.set(text, result);
      }
      return result;
    };
  })();

  // A failed create (download refused, no click) can be retried
  created.catch(() => translators.delete(pair));
  translators.set(pair, created);
  return created;
}
