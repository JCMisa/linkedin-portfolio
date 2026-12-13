import { describe, expect, it } from "vitest";
import { buildLlmsTxt } from "./llms";
import { siteConfig } from "./seo";

describe("buildLlmsTxt", () => {
  it("renders structured Markdown with key pages, featured projects, and resumes", () => {
    const output = buildLlmsTxt({
      personalInfo: null,
      featuredProjects: [
        {
          id: "proj-1",
          title: "ResuMe",
          description:
            "<p>AI resume builder with <strong>voice</strong> mock interviews.</p>",
          techStacks: ["Next.js", "TypeScript"],
          liveLink: null,
          githubLink: null,
        },
      ],
      resumes: [
        {
          id: "res-1",
          slug: "it",
          title: "IT Resume",
          source: "upload",
          url: "https://example.com/it.pdf",
          isDefault: true,
        },
      ],
      totalProjects: 49,
      totalCertificates: 52,
    });

    expect(output).toContain(`# ${siteConfig.brandName} — ${siteConfig.name}`);
    expect(output).toContain(
      `- [ResuMe](${siteConfig.url}/projects/proj-1) [Next.js, TypeScript]: AI resume builder with voice mock interviews.`,
    );
    expect(output).toContain(
      `- [IT Resume](${siteConfig.url}/resume/it) (Default)`,
    );
    expect(output).toContain("49 portfolio projects");
    expect(output).toContain("52 verified certifications");
  });
});
