import { describe, expect, it } from "vitest";
import type { SearchItem } from "./constants";
import { rankSearch } from "./rank";

const item = (
  id: string,
  title: string,
  extra: Partial<Pick<SearchItem, "subtitle" | "keywords">> = {},
): SearchItem => ({
  kind: "project",
  id,
  title,
  href: `/projects/${id}`,
  ...extra,
});

describe("rankSearch", () => {
  it("returns items untouched for empty or whitespace queries", () => {
    const items = [item("1", "Alpha"), item("2", "Beta")];
    expect(rankSearch(items, "")).toBe(items);
    expect(rankSearch(items, "   ")).toBe(items);
  });

  it("ranks exact > prefix > word boundary > substring > subtitle/keywords", () => {
    const items = [
      item("kw", "Showcase", { keywords: ["nextjs app"] }),
      item("sub-bound", "Dashboard", { subtitle: "Built with react" }),
      item("title-sub", "myreactapp"),
      item("title-bound", "Portfolio react"),
      item("title-prefix", "Reactive UI"),
      item("exact", "React"),
    ];
    expect(rankSearch(items, "react").map((i) => i.id)).toEqual([
      "exact",
      "title-prefix",
      "title-bound",
      "title-sub",
      "sub-bound",
    ]);
  });

  it("normalizes diacritics and case", () => {
    const items = [item("cv", "Résumé Builder")];
    expect(rankSearch(items, "RESUME").map((i) => i.id)).toEqual(["cv"]);
  });

  it("requires every word and boosts exact multi-word phrases in the title", () => {
    const items = [
      item("split", "Next.js Portfolio", { keywords: ["ai assistant"] }),
      item("phrase", "AI Assistant Portfolio"),
      item("missing-word", "AI Portfolio"),
    ];
    expect(rankSearch(items, "ai assistant").map((i) => i.id)).toEqual([
      "phrase",
      "split",
    ]);
  });

  it("preserves original order for equal-scoring ties", () => {
    const items = [
      item("first", "Project Alpha", { keywords: ["typescript"] }),
      item("second", "Project Beta", { keywords: ["typescript"] }),
    ];
    expect(rankSearch(items, "typescript").map((i) => i.id)).toEqual([
      "first",
      "second",
    ]);
  });
});
