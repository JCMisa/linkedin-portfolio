"use client";

import { useEffect, useState } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LANGUAGES, type LanguageCode } from "../constants";
import { applyLanguage, showOriginal } from "../lib/controller";
import { useTranslationState } from "../lib/store";
import {
  isTranslationSupported,
  translationAvailability,
} from "../lib/support";
import type { Availability } from "../lib/translator-api";

type Availabilities = Partial<Record<LanguageCode, Availability>>;

const rowClass =
  "flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent";

/** How to translate with the browser itself, where the API doesn't exist. */
function BrowserHelp() {
  return (
    <div className="space-y-2 text-sm">
      <p>
        One-click translation works in Chrome on a computer. Your browser can
        still translate this page:
      </p>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        <li>Chrome on a phone: menu (⋮), then Translate</li>
        <li>Safari: the page menu in the address bar, then Translate</li>
        <li>Firefox: the translate button in the address bar or menu</li>
        <li>Edge: right-click the page, then Translate</li>
      </ul>
    </div>
  );
}

/**
 * The language list. Only ever rendered on the client after a click, so it
 * can ask the browser what it supports while rendering.
 */
function LanguageList() {
  const { active, pending, progress, failed } = useTranslationState();
  const [availability, setAvailability] = useState<Availabilities>({});

  useEffect(() => {
    let mounted = true;
    for (const { code } of LANGUAGES) {
      void translationAvailability(code).then((result) => {
        if (mounted && result !== "unsupported") {
          setAvailability((previous) => ({ ...previous, [code]: result }));
        }
      });
    }
    return () => {
      mounted = false;
    };
  }, []);

  const nameOf = (code: LanguageCode) =>
    LANGUAGES.find((l) => l.code === code)?.name;

  // Languages the browser can't translate yet go to the bottom; the sort is
  // stable, so the rest keep their order
  const languages = [...LANGUAGES].sort(
    (a, b) =>
      Number(availability[a.code] === "unavailable") -
      Number(availability[b.code] === "unavailable"),
  );

  return (
    <div className="space-y-2">
      <ul>
        <li>
          <button
            type="button"
            aria-pressed={!active && !pending}
            onClick={showOriginal}
            className={rowClass}
          >
            <span translate="no">English</span>
            {active || pending ? (
              <span className="text-xs text-muted-foreground">
                {active ? "Show original" : "Cancel"}
              </span>
            ) : (
              <CheckIcon className="size-4 text-primary" />
            )}
          </button>
        </li>
        {languages.map(({ code, nativeName }) => {
          const unavailable = availability[code] === "unavailable";
          return (
            <li key={code}>
              <button
                type="button"
                aria-pressed={active === code}
                disabled={unavailable}
                onClick={() => void applyLanguage(code)}
                className={rowClass}
              >
                <span
                  translate="no"
                  className={cn(unavailable && "text-muted-foreground")}
                >
                  {nativeName}
                </span>
                {pending === code ? (
                  <Loader2Icon className="size-4 animate-spin text-primary" />
                ) : active === code ? (
                  <CheckIcon className="size-4 text-primary" />
                ) : unavailable ? (
                  <span className="text-xs text-muted-foreground">
                    Not offered by your browser yet
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="px-2 text-xs text-muted-foreground">
        {pending
          ? progress !== null && progress < 1
            ? `Downloading ${nameOf(pending)}… ${Math.round(progress * 100)}%`
            : `Preparing ${nameOf(pending)}…`
          : failed
            ? `Couldn't start ${nameOf(failed)}. Try again.`
            : "Translated on your device by your browser."}
      </p>
    </div>
  );
}

export default function LanguagePanel() {
  return isTranslationSupported() ? <LanguageList /> : <BrowserHelp />;
}
