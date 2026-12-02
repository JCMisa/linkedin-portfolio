import { describe, expect, it } from "vitest";
import { activityVerb, hashtag, linkDomain } from "./post";

const who = { name: "Alice", image: null };

describe("activityVerb", () => {
  it("names the reaction or the action", () => {
    expect(
      activityVerb({ ...who, kind: "reaction", reaction: "insightful" }),
    ).toBe("finds this insightful");
    expect(activityVerb({ ...who, kind: "reply", reaction: null })).toBe(
      "replied to a comment",
    );
    expect(activityVerb({ ...who, kind: "share", reaction: null })).toBe(
      "shared this",
    );
  });

  it("can name the post instead of 'this'", () => {
    expect(
      activityVerb({ kind: "reaction", reaction: "funny" }, "ResuMe"),
    ).toBe("finds ResuMe funny");
    expect(activityVerb({ kind: "reply", reaction: null }, "ResuMe")).toBe(
      "replied to a comment on ResuMe",
    );
    expect(activityVerb({ kind: "comment", reaction: null }, "ResuMe")).toBe(
      "commented on ResuMe",
    );
  });
});

describe("hashtag", () => {
  it("drops spaces, dots and hyphens", () => {
    expect(hashtag("Tailwind CSS")).toBe("#TailwindCSS");
    expect(hashtag("Next.js")).toBe("#Nextjs");
    expect(hashtag("shadcn-ui")).toBe("#shadcnui");
    expect(hashtag("C#")).toBe("#C#");
  });
});

describe("linkDomain", () => {
  it("is the host without www", () => {
    expect(linkDomain("https://www.example.com/a?b=1")).toBe("example.com");
    expect(linkDomain("https://github.com/someone/repo")).toBe("github.com");
    expect(linkDomain("not a url")).toBe("not a url");
  });
});
