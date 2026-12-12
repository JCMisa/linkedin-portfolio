/**
 * Pure helpers for the page translator: which strings are worth sending to
 * the translator, and running the calls a few at a time. No DOM here, so
 * they're unit-tested (`text.test.ts`).
 */

/** Splits off leading and trailing whitespace, which is kept as is. */
export function splitWhitespace(value: string) {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(value);
  // The pattern always matches; the fallback only satisfies the types
  if (!match) return { lead: "", core: value, trail: "" };
  return { lead: match[1], core: match[2], trail: match[3] };
}

const HAS_LETTER = /\p{L}/u;
const URL_LIKE = /^(https?:\/\/|www\.)\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// "#nextjs", "@john", or several of them: names, never words to translate
const TAGS_ONLY = /^([#@][\p{L}\p{N}_.-]+\s*)+$/u;
// "v3", "2x", "3D", "10k", "Q4": a letter or two stuck to digits
const NUMBER_LIKE = /^\p{N}*\p{L}{0,2}\p{N}+\p{L}{0,2}$/u;

/**
 * Whether a trimmed string should go to the translator. Skips text with no
 * letters (numbers, dates like "12/03", symbols, emoji), single letters,
 * links, email addresses, hashtags and mentions.
 */
export function shouldTranslate(core: string) {
  if (core.length < 2) return false;
  if (!HAS_LETTER.test(core)) return false;
  return (
    !URL_LIKE.test(core) &&
    !EMAIL.test(core) &&
    !TAGS_ONLY.test(core) &&
    !NUMBER_LIKE.test(core)
  );
}

/**
 * Calls `run` for every item with at most `limit` calls running at once,
 * in order. One failure doesn't stop the rest; failures go to `onError`.
 */
export async function runPool<T>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<void>,
  onError?: (error: unknown) => void,
) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      try {
        await run(item);
      } catch (error) {
        onError?.(error);
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
}
