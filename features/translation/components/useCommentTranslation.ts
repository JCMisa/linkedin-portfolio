"use client";

import { useEffect, useState } from "react";
import {
  canOfferTranslation,
  translateComment,
} from "../lib/comment-translator";
import { readerLanguage } from "../lib/language";
import { useTranslationState } from "../lib/store";

type Status = "working" | "failed" | "same";

/**
 * "See translation" for one comment. The translated text is React state (the
 * comment itself is `translate="no"`), so the page translator never touches
 * it. `label` is null when there is nothing to offer.
 */
export function useCommentTranslation(content: string | null) {
  const { active } = useTranslationState();
  // Everything below belongs to one comment text in one page language: an
  // edit or a language switch makes it stale without any resetting
  const key = `${active ?? ""}\n${content ?? ""}`;
  const [offer, setOffer] = useState<{ key: string; target: string }>();
  const [result, setResult] = useState<{ key: string; text: string }>();
  const [state, setState] = useState<{ key: string; status: Status }>();
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    const target = readerLanguage(active, navigator.language);
    if (!content || !target) return;
    let mounted = true;
    void canOfferTranslation(content, target).then((ok) => {
      if (mounted && ok) setOffer({ key, target });
    });
    return () => {
      mounted = false;
    };
  }, [active, content, key]);

  const target = offer?.key === key ? offer.target : null;
  const status = state?.key === key ? state.status : null;
  const translated = result?.key === key ? result.text : null;
  const visible = showing && translated !== null;

  const toggle = async () => {
    if (!content || !target || status === "working") return;
    if (translated !== null) {
      setShowing((s) => !s);
      return;
    }
    setState({ key, status: "working" });
    try {
      const text = await translateComment(content, target);
      if (text === null) {
        setState({ key, status: "same" });
        return;
      }
      setResult({ key, text });
      setShowing(true);
      setState(undefined);
    } catch (error) {
      console.warn("Couldn't translate a comment", error);
      setState({ key, status: "failed" });
    }
  };

  let label: string | null = null;
  if (target) {
    if (status === "working") label = "Translating…";
    else if (status === "failed") label = "Couldn't translate. Try again";
    else if (status === "same") label = "Already in your language";
    else label = visible ? "See original" : "See translation";
  }

  return {
    /** What to show: the translation when asked for, else the original. */
    text: visible ? translated : content,
    /** The language of `text` when it's a translation. */
    lang: visible ? (target ?? undefined) : undefined,
    label,
    disabled: status === "working" || status === "same",
    toggle,
  };
}
