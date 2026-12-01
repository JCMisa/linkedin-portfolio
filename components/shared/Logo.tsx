import { cn } from "@/lib/utils";

/**
 * The "JC" mark, drawn in LinkedIn's rounded-square shape. Light mode uses
 * the accent color with white letters; dark mode is a white square with dark
 * letters, like LinkedIn's dark navbar. Keep the shapes in sync with
 * public/logo.svg (the static icons are generated from it).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 72"
      aria-hidden
      focusable="false"
      className={cn("size-8.5 shrink-0", className)}
    >
      <rect width="72" height="72" rx="6.5" className="fill-logo" />
      <path
        d="M26 12V46A10 10 0 0 1 16 56H11M62 17.5H53A10 10 0 0 0 43 27.5V46A10 10 0 0 0 53 56H62"
        fill="none"
        strokeWidth="11"
        className="stroke-logo-foreground"
      />
    </svg>
  );
}
