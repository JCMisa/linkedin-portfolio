import type { SearchItem } from "./constants";

const normalize = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); // "résumé" matches "resume"

/** How well one search word matches an item (0 = not at all). */
function wordScore(word: string, title: string, rest: string) {
  if (title === word) return 100;
  if (title.startsWith(word)) return 80;
  if (new RegExp(`\\b${escapeRegExp(word)}`).test(title)) return 60;
  if (title.includes(word)) return 40;
  if (new RegExp(`\\b${escapeRegExp(word)}`).test(rest)) return 20;
  if (rest.includes(word)) return 10;
  return 0;
}

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Ranks items for a query. Every word has to match somewhere; title
 * matches beat tech-stack, subtitle and description matches. Plain
 * substring rules, not fuzzy ones, so "react" never matches "Certificates".
 */
export function rankSearch(items: SearchItem[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;

  const phrase = words.join(" ");
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = normalize(item.title);
    const rest = normalize(
      [item.subtitle ?? "", ...(item.keywords ?? [])].join(" "),
    );
    let score = 0;
    for (const word of words) {
      const s = wordScore(word, title, rest);
      if (s === 0) {
        score = 0;
        break;
      }
      score += s;
    }
    if (score === 0) continue;
    if (words.length > 1 && title.includes(phrase)) score += 50; // whole phrase
    scored.push({ item, score });
  }
  // Stable: equal scores keep the index order (newest first)
  return scored.sort((a, b) => b.score - a.score).map((s) => s.item);
}
