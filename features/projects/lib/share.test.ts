import { describe, expect, it } from "vitest";
import { shareLinks } from "./share";

describe("shareLinks", () => {
  const url = "https://example.com/projects/abc?x=1&y=2";
  const links = shareLinks(url, 'R&D: "Tools" #1');
  const encoded = encodeURIComponent(url);

  it("puts the encoded project link in every network's URL", () => {
    for (const [channel, href] of Object.entries(links)) {
      expect(href, channel).toContain(encoded);
      // The raw link's & would split the query string
      expect(href, channel).not.toContain("x=1&y=2");
    }
  });

  it("uses each network's public share endpoint", () => {
    expect(links.linkedin).toMatch(
      /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/,
    );
    expect(links.facebook).toMatch(
      /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/,
    );
    expect(links.x).toMatch(/^https:\/\/x\.com\/intent\/post\?url=/);
    expect(links.whatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(links.telegram).toMatch(/^https:\/\/t\.me\/share\/url\?url=/);
    expect(links.email).toMatch(/^mailto:\?subject=/);
  });

  it("encodes the title so symbols survive", () => {
    const text = new URL(links.x).searchParams.get("text");
    expect(text).toBe('Check out this project: R&D: "Tools" #1');
    const subject = new URL(
      links.email.replace("mailto:", "mailto:x"),
    ).searchParams.get("subject");
    expect(subject).toBe('R&D: "Tools" #1');
  });
});
