"use client";

import { StarIcon } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5] as const;
const LABELS = ["Poor", "Fair", "Good", "Great", "Excellent"];

/**
 * Accessible 1–5 star picker: a radio group (arrow keys move, Space/Enter
 * select), each star labeled ("4 stars, Great").
 */
export function StarRatingInput({
  value,
  onChange,
  invalid,
  id,
}: {
  value: number | undefined;
  onChange: (value: number) => void;
  invalid?: boolean;
  id?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = value ?? 0;

  const move = (to: number) => {
    const next = Math.min(5, Math.max(1, to));
    onChange(next);
    refs.current[next - 1]?.focus();
  };

  return (
    <div className="flex items-center gap-3">
      <div
        id={id}
        role="radiogroup"
        aria-label="Rating"
        aria-invalid={invalid || undefined}
        className="flex items-center gap-1"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            move(current + 1);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            move(current - 1);
          }
        }}
      >
        {STARS.map((n) => {
          const checked = current === n;
          return (
            <button
              key={n}
              ref={(el) => {
                refs.current[n - 1] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${n} star${n > 1 ? "s" : ""}, ${LABELS[n - 1]}`}
              // Roving tabindex: one tab stop for the whole group
              tabIndex={checked || (current === 0 && n === 1) ? 0 : -1}
              onClick={() => onChange(n)}
              className="rounded-sm p-0.5 transition-transform hover:scale-110"
            >
              <StarIcon
                className={cn(
                  "size-7",
                  n <= current
                    ? "fill-primary text-primary"
                    : "text-muted-foreground",
                )}
              />
            </button>
          );
        })}
      </div>
      <span className="text-sm text-muted-foreground" aria-hidden>
        {current ? LABELS[current - 1] : "Select a rating"}
      </span>
    </div>
  );
}
