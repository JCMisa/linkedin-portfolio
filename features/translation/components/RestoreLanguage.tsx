"use client";

import { useEffect } from "react";
import { isLanguageCode, LANGUAGE_STORAGE_KEY } from "../constants";

/**
 * Re-applies the visitor's remembered language after the page loads.
 * Visitors who never translate download nothing.
 */
export function RestoreLanguage() {
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {
      return;
    }
    if (!isLanguageCode(saved)) return;
    const code = saved;
    void import("../lib/controller").then((m) => m.restoreSavedLanguage(code));
  }, []);

  return null;
}
