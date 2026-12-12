import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind class names. Imported by nearly every component, so keep
 * this module tiny: anything heavier belongs in its own file.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Simple singular/plural label formatter, e.g. `plural(3, "post") -> "3 posts"`. */
export function plural(
  count: number,
  singular: string,
  pluralForm = `${singular}s`,
) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : pluralForm}`;
}
