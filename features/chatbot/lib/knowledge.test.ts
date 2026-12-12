import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildPortfolioKnowledge,
  type KnowledgeProfile,
  type PortfolioKnowledgeSource,
} from "./knowledge";

const timestamp = new Date("2026-01-01T00:00:00.000Z");

function makeProfile(
  overrides: Partial<KnowledgeProfile> = {},
): KnowledgeProfile {
  return {
    name: "John Carlo Misa",
    industryRole: "Full-Stack Developer & E-Commerce Specialist",
    city: "San Pablo City",
    province: "Laguna",
    country: "Philippines",
    linkedinLink: "https://linkedin.com/in/jcmisa",
    portfolioLink: "https://jcm-portfolio.vercel.app",
    githubLink: "https://github.com/JCMisa",
    facebookLink: "",
    instagramLink: "",
    xLink: "",
    about:
      '<p>Building <strong>fast</strong> web apps &amp; AI tools.</p><script>alert("xss")</script>',
    skills: [
      {
        id: "sk-1",
        title: "Frontend",
        description: "<p>Modern <em>React</em> &amp; Next.js UI</p>",
        items: ["Next.js", "TypeScript", "Tailwind CSS"],
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ],
    experiences: [
      {
        id: "exp-1",
        title: "Frontend Developer",
        company: "Acme Corp",
        description:
          "<ul><li>Shipped <strong>Mapbox</strong> dashboard</li><li>Cut load time by 40%</li></ul>",
        bannerImg: "https://res.cloudinary.com/demo/image/upload/banner.png",
        dateFrom: "2025-01-01",
        dateTo: "",
        skills: ["React", "TypeScript"],
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ],
    services: ["Web Development", "Shopify Customization"],
    topVoices: [
      {
        id: "tv-1",
        name: "Jane Doe",
        profileImg: "https://res.cloudinary.com/demo/image/upload/avatar.png",
        company: "Tech Studio",
        comment: "<p>Great <strong>attention</strong> to detail!</p>",
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ],
    ...overrides,
  };
}

describe("buildPortfolioKnowledge", () => {
  it("strips rich-text HTML and scripts from profile, projects, and certificates", () => {
    const source: PortfolioKnowledgeSource = {
      profile: makeProfile(),
      projects: [
        {
          id: "proj-1",
          title: "Aidea Health",
          description:
            '<p>AI health companion built with <a href="https://nextjs.org">Next.js</a>.<script>steal()</script></p>',
          githubLink: "https://github.com/JCMisa/aidea",
          liveLink: "https://aidea.example.com",
          techStacks: ["Next.js", "Gemini API"],
          category: "software",
          featured: true,
        },
      ],
      certificates: [
        {
          title: "Google Gemini Developer Badge",
          description: "<p>Completed <em>Gemini</em> API track.</p>",
          acquiredDate: new Date("2026-03-15T00:00:00.000Z"),
        },
      ],
      resumes: [
        {
          title: "Software Engineering Resume",
          slug: "software-engineering-resume",
          isDefault: true,
        },
      ],
    };

    const output = buildPortfolioKnowledge(source);

    expect(output).toContain("Building fast web apps & AI tools.");
    expect(output).toContain("Modern React & Next.js UI");
    expect(output).toContain("Shipped Mapbox dashboard");
    expect(output).toContain("AI health companion built with Next.js.");
    expect(output).toContain("Completed Gemini API track.");
    expect(output).toContain("Google Gemini Developer Badge (2026-03)");
    expect(output).toContain(
      "Software Engineering Resume: /resume/software-engineering-resume [Default]",
    );
    expect(output).toContain("[Featured, Software & AI]");
    expect(output).toContain(
      "Frontend Developer at Acme Corp [2025-01-01 to Present]",
    );
    expect(output).not.toContain("<p>");
    expect(output).not.toContain("<strong>");
    expect(output).not.toContain("<script>");
    expect(output).not.toContain("alert(");
    expect(output).not.toContain("steal()");
  });

  it("handles missing or empty optional fields without leaking null/undefined", () => {
    const source: PortfolioKnowledgeSource = {
      profile: makeProfile({
        industryRole: "  ",
        city: "",
        province: "",
        country: "",
        linkedinLink: "",
        portfolioLink: "",
        githubLink: "",
        about: "   ",
        skills: [],
        experiences: [
          {
            id: "exp-min",
            title: "Freelance Developer",
            company: undefined,
            description: "",
            bannerImg: "",
            dateFrom: "",
            dateTo: "",
            skills: undefined,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ],
        services: [],
        topVoices: [],
      }),
      projects: [
        {
          id: "proj-empty",
          title: "Minimal App",
          description: null,
          githubLink: null,
          liveLink: null,
          techStacks: null,
          category: null,
          featured: false,
        },
      ],
      certificates: [
        {
          title: "Undated Certificate",
          description: null,
          acquiredDate: null,
        },
      ],
      resumes: [],
    };

    const output = buildPortfolioKnowledge(source);

    expect(output).toContain("- Name: John Carlo Misa");
    expect(output).toContain("- Freelance Developer");
    expect(output).toContain("- Minimal App — Page: /projects/proj-empty");
    expect(output).toContain("- Undated Certificate");
    expect(output).not.toContain("null");
    expect(output).not.toContain("undefined");
    expect(output).not.toContain("## Skills");
    expect(output).not.toContain("## Resumes");
  });

  it("handles completely empty portfolio records deterministically", () => {
    const emptySource: PortfolioKnowledgeSource = {
      profile: null,
      projects: [],
      certificates: [],
      resumes: [],
    };

    const first = buildPortfolioKnowledge(emptySource);
    const second = buildPortfolioKnowledge(emptySource);

    expect(first).toBe(second);
    expect(first).toContain("## Portfolio Site Pages");
    expect(first).toContain("/contact");
    expect(first).not.toContain("## Profile");
    expect(first).not.toContain("## Projects");
  });

  it("truncates overly long descriptions to keep the prompt compact", () => {
    const longAbout = `<p>${"word ".repeat(500)}</p>`;
    const output = buildPortfolioKnowledge({
      profile: makeProfile({ about: longAbout }),
      projects: [],
      certificates: [],
      resumes: [],
    });

    const aboutLine = output
      .split("\n")
      .find((line) => line.startsWith("- About: "));
    expect(aboutLine).toBeDefined();
    expect(aboutLine!.length).toBeLessThan(1600);
    expect(aboutLine!.endsWith("…")).toBe(true);
  });

  it("excludes private, email, phone, and visitor fields from output and DB queries", () => {
    // Pass extra non-public fields as an untrusted object would have
    const leakyProfile = {
      ...makeProfile(),
      email: "private-owner@example.com",
      contactNumber: "+63-917-000-0000",
      userId: "user_secret123",
    } as KnowledgeProfile;

    const output = buildPortfolioKnowledge({
      profile: leakyProfile,
      projects: [],
      certificates: [],
      resumes: [],
    });

    expect(output).not.toContain("private-owner@example.com");
    expect(output).not.toContain("+63-917-000-0000");
    expect(output).not.toContain("user_secret123");

    // Verify the DB query file itself never references private tables or contact columns
    const sourceCode = readFileSync(
      path.join(process.cwd(), "features/chatbot/lib/knowledge.ts"),
      "utf8",
    );
    expect(sourceCode).not.toContain("PersonalInfo.email");
    expect(sourceCode).not.toContain("PersonalInfo.contactNumber");
    expect(sourceCode).not.toContain("ContactInquiries");
    expect(sourceCode).not.toContain("Concerns");
    expect(sourceCode).not.toMatch(/\bUsers\b/);
  });
});
