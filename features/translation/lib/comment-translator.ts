/**
 * Translating one comment on request: which language it's in (the browser's
 * LanguageDetector), whether to offer it, and the translation itself.
 */
import { SOURCE_LANGUAGE } from "../constants";
import { detectedSource } from "./language";
import { getTextTranslator, isTranslationSupported } from "./support";
import { runPool, shouldTranslate } from "./text";
import {
  getDetectorApi,
  getTranslatorApi,
  type BrowserDetector,
} from "./translator-api";

let detector: Promise<BrowserDetector> | undefined;

/** Needs a click if the detector still has to be downloaded. */
function getDetector() {
  const api = getDetectorApi();
  if (!api) return undefined;
  if (!detector) {
    detector = api.create();
    detector.catch(() => (detector = undefined));
  }
  return detector;
}

/** Whether detecting works right now, without a click or a download. */
async function canDetectNow() {
  try {
    return (await getDetectorApi()?.availability()) === "available";
  } catch {
    return false;
  }
}

async function detect(text: string) {
  const ready = getDetector();
  if (!ready) return null;
  return detectedSource(await (await ready).detect(text));
}

/**
 * Whether to show "See translation": the comment has words, isn't already
 * in `target` (when that can be told without a download), and the browser
 * can translate that pair. When unsure, the comment is taken to be English.
 */
export async function canOfferTranslation(text: string, target: string) {
  const api = getTranslatorApi();
  if (!isTranslationSupported() || !api || !shouldTranslate(text.trim())) {
    return false;
  }
  try {
    const found = (await canDetectNow()) ? await detect(text) : null;
    const source = found ?? SOURCE_LANGUAGE;
    if (found === target) return false;
    // An English comment and an English reader: nothing to do
    if (source === target) return false;
    const availability = await api.availability({
      sourceLanguage: source,
      targetLanguage: target,
    });
    return availability !== "unavailable";
  } catch {
    return false;
  }
}

/**
 * The comment in `target`, line by line so its line breaks survive. Null
 * when it turns out to be in that language already. Call from a click.
 */
export async function translateComment(text: string, target: string) {
  // A detector that fails (or isn't there) leaves the comment as English
  const source = (await detect(text).catch(() => null)) ?? SOURCE_LANGUAGE;
  if (source === target) return null;

  const translate = await getTextTranslator(target, undefined, source);
  const lines = text.split("\n");
  const translated = [...lines];
  const errors: unknown[] = [];
  await runPool(
    [...lines.keys()],
    4,
    async (i) => {
      if (lines[i].trim()) translated[i] = await translate(lines[i]);
    },
    (error) => errors.push(error),
  );
  if (errors.length) throw errors[0];
  return translated.join("\n");
}
