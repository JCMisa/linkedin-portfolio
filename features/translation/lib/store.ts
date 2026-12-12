"use client";

import { useSyncExternalStore } from "react";
import type { LanguageCode } from "../constants";

/**
 * What the page is translated to right now, shared by every language
 * button. Tiny on purpose: it's in the navbar's bundle, while the code
 * that translates (`controller.ts`) is loaded on demand.
 */
export type TranslationState = {
  /** The language the page is shown in; null is the original English. */
  active: LanguageCode | null;
  /** A language being prepared (downloading its model). */
  pending: LanguageCode | null;
  /** Download progress of `pending`, 0–1, when the browser reports it. */
  progress: number | null;
  /** The language that last failed to start. */
  failed: LanguageCode | null;
};

const INITIAL: TranslationState = {
  active: null,
  pending: null,
  progress: null,
  failed: null,
};

let state = INITIAL;
const listeners = new Set<() => void>();

export function setTranslationState(patch: Partial<TranslationState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export const getTranslationState = () => state;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useTranslationState() {
  return useSyncExternalStore(subscribe, getTranslationState, () => INITIAL);
}
