import { describe, expect, it } from "vitest";
import { projectPostJsonLd, siteConfig } from "./seo";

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
});
