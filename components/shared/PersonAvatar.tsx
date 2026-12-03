import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * Shades of the visitor's selected theme color (never fixed hues), each with
 * a text color that keeps AA contrast in light and dark mode.
 */
const TONES = [
  "bg-primary text-primary-foreground",
  "bg-primary-soft text-primary",
  "bg-primary/25 text-foreground",
  "bg-accent text-accent-foreground",
] as const;

/**
 * "John Carlo Misa" → "JM"; "jcm" → "J"; "Grace 🎉" → "G".
 * Only whole letters/digits count: indexing a string by UTF-16 unit would
 * split an emoji in half (and break hydration).
 */
export function initialsOf(name: string) {
  const firsts = name
    .split(/\s+/)
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0])
    .filter((c): c is string => !!c);
  if (firsts.length === 0) return "?";
  const last = firsts.length > 1 ? firsts[firsts.length - 1] : "";
  return (firsts[0] + last).toUpperCase();
}

/** Same name → same tone on every render and every page. */
function toneOf(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

/**
 * A person's photo, or their initials on a theme-colored circle when there
 * is no photo or it fails to load. Decorative (alt=""): always render the
 * name next to it.
 */
export function PersonAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-10 shrink-0", className)}>
      {src && <AvatarImage src={src} alt="" className="object-cover" />}
      <AvatarFallback
        aria-hidden
        translate="no"
        className={cn("text-sm font-semibold", toneOf(name))}
      >
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}
