"use client";

import { toast } from "sonner";
import {
  LANGUAGE_STORAGE_KEY,
  LANGUAGES,
  type LanguageCode,
} from "../constants";
import type { PageTranslation } from "./page-translator";
import { getTranslationState, setTranslationState } from "./store";
import { getTextTranslator, translationAvailability } from "./support";

const TOAST_ID = "translation";

let current: PageTranslation | null = null;
// Only the newest choice applies: an older download may finish later
let latest = 0;

function remember(code: LanguageCode | null) {
  try {
    if (code) localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    else localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  } catch {
    // Storage blocked: the choice lasts for this visit only
  }
}

function announce(code: LanguageCode) {
  const language = LANGUAGES.find((l) => l.code === code);
  toast(
    <span>
      Translated by your browser to{" "}
      <span translate="no">{language?.nativeName}</span>
    </span>,
    {
      id: TOAST_ID,
      duration: 10_000,
      action: { label: "Show original", onClick: showOriginal },
    },
  );
}

/**
 * Translates the page into `code`. Call it straight from the click: a
 * language that still has to be downloaded needs one, so the translator is
 * requested before anything is awaited.
 */
export async function applyLanguage(code: LanguageCode) {
  const { active, pending } = getTranslationState();
  if (pending === code || (!pending && active === code)) return;

  const request = ++latest;
  setTranslationState({ pending: code, progress: null, failed: null });
  const translator = getTextTranslator(code, (progress) => {
    if (request === latest) setTranslationState({ progress });
  });

  try {
    const [translate, { translatePage }] = await Promise.all([
      translator,
      import("./page-translator"),
    ]);
    if (request !== latest) return;
    current?.restore();
    current = translatePage({ translate, lang: code });
    remember(code);
    setTranslationState({ active: code, pending: null, progress: null });
    announce(code);
  } catch (error) {
    console.warn("Translation couldn't start", error);
    if (request === latest) {
      setTranslationState({ pending: null, progress: null, failed: code });
    }
  }
}

/** Back to English, and forget the choice. */
export function showOriginal() {
  latest++;
  current?.restore();
  current = null;
  remember(null);
  toast.dismiss(TOAST_ID);
  setTranslationState({
    active: null,
    pending: null,
    progress: null,
    failed: null,
  });
}

/**
 * On a new visit: translates into the remembered language, but only when
 * the browser can do it without a click (the model is already there).
 */
export async function restoreSavedLanguage(code: LanguageCode) {
  const availability = await translationAvailability(code);
  // The visitor may have picked something while we were checking
  if (availability === "available" && latest === 0) await applyLanguage(code);
}
