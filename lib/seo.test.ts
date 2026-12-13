import { describe, expect, it } from "vitest";
import { richTextToPlainText } from "./rich-text";
import {
  personJsonLd,
  projectPostJsonLd,
  siteConfig,
  toMetaDescription,
  websiteJsonLd,
} from "./seo";

const project = {
  id: "abc",
  title: "A project",
  description: null,
  image: null,
  techStacks: [],
  createdAt: new Date("2026-05-21T00:00:00Z"),
  updatedAt: new Date("2026-05-22T00:00:00Z"),
};

describe("projectPostJsonLd", () => {
  it("counts replies as comments and fills in missing text and image", () => {
    const data = projectPostJsonLd({
      project,
      counts: { reactions: 3, comments: 2, replies: 1, shares: 4 },
    });
    expect(data).toMatchObject({
      url: `${siteConfig.url}/projects/abc`,
      text: "A project",
      image: `${siteConfig.url}/opengraph-image`,
      datePublished: "2026-05-21T00:00:00.000Z",
      commentCount: 3,
    });
    expect(
      data.interactionStatistic.map((i) => i.userInteractionCount),
    ).toEqual([3, 3, 4]);
    expect(data.author).not.toHaveProperty("@context");
  });

  it("strips rich HTML tags from project description text and falls back on empty markup", () => {
    const rich = projectPostJsonLd({
      project: {
        ...project,
        description:
          '<p>Built <strong>full-stack</strong> app with <a href="https://example.com">live demo</a>.</p>',
      },
      counts: { reactions: 0, comments: 0, replies: 0, shares: 0 },
    });
    expect(rich.text).toBe("Built full-stack app with live demo.");

    const emptyHtml = projectPostJsonLd({
      project: { ...project, description: "<p><br></p>" },
      counts: { reactions: 0, comments: 0, replies: 0, shares: 0 },
    });
    expect(emptyHtml.text).toBe("A project");

    expect(
      toMetaDescription(
        richTextToPlainText(
          "<p>A <strong>clean</strong> summary</p><ul><li>One</li><li>Two</li></ul>",
        ),
      ),
    ).toBe("A clean summary One Two");
  });
});

describe("site JSON-LD", () => {
  it("exposes JCM Portfolio branding and search action in websiteJsonLd", () => {
    const site = websiteJsonLd();
    expect(site).toMatchObject({
      "@type": "WebSite",
      name: "JCM Portfolio",
      url: siteConfig.url,
    });
    expect(site.alternateName).toContain("JCM");
    expect(site.potentialAction.target).toContain("/projects?q=");
  });

  it("includes JCM alternate names and core skills in personJsonLd", () => {
    const person = personJsonLd();
    expect(person.alternateName).toEqual(
      expect.arrayContaining(["JCM", "JCM Portfolio", "JCMisa"]),
    );
    expect(person.knowsAbout).toContain("Next.js");
  });
});
