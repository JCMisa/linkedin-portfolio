import { describe, expect, it } from "vitest";
import {
  buildCertificatesDashboard,
  inferCertificateIssuer,
} from "./dashboard";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("inferCertificateIssuer", () => {
  it("recognizes known vendors in title or description and falls back cleanly", () => {
    expect(inferCertificateIssuer("AWS Academy Cloud Foundations", null)).toBe(
      "AWS",
    );
    expect(
      inferCertificateIssuer(
        "Gemini API Developer",
        "Issued by Google Cloud Skills Boost",
      ),
    ).toBe("Google");
    expect(
      inferCertificateIssuer("React Fundamentals | Frontend Masters", null),
    ).toBe("Frontend Masters");
    expect(
      inferCertificateIssuer(
        "Certificate of Completion – Introduction to AI",
        "Issued by Simplilearn SkillUp",
      ),
    ).toBe("Simplilearn");
    expect(
      inferCertificateIssuer("Internal Hackathon Winner", "First place"),
    ).toBe("Other");
  });

  it("strips HTML tags and link attributes before matching known issuers", () => {
    expect(
      inferCertificateIssuer(
        "AI Foundations",
        "<p>Issued by <strong>Google</strong> <em>Cloud</em> Skills Boost.</p>",
      ),
    ).toBe("Google");
    expect(
      inferCertificateIssuer(
        "Community Workshop",
        '<p>Notes at <a href="https://aws.amazon.com">event page</a>.</p>',
      ),
    ).toBe("Other");
  });
});

describe("buildCertificatesDashboard", () => {
  it("handles an empty certificates list", () => {
    expect(buildCertificatesDashboard([])).toEqual({
      kpis: {
        total: 0,
        issuers: 0,
        latestYear: null,
        latestYearCount: 0,
        topIssuer: null,
      },
      byYear: [],
      byIssuer: [],
      availableYears: [],
    });
  });

  it("fills continuous years, counts named issuers, and skips undated certs in year chart", () => {
    const stats = buildCertificatesDashboard([
      {
        title: "AWS Cloud Practitioner",
        description: null,
        acquiredDate: utc("2024-05-10"),
        createdAt: utc("2024-05-10"),
      },
      {
        title: "AWS Solutions Architect",
        description: null,
        acquiredDate: utc("2026-02-01"),
        createdAt: utc("2026-02-01"),
      },
      {
        title: "Introduction to Cybersecurity",
        description: "Cisco Networking Academy",
        acquiredDate: utc("2026-03-15"),
        createdAt: utc("2026-03-15"),
      },
      {
        title: "Undated Workshop",
        description: "Local event",
        acquiredDate: null,
        createdAt: utc("2025-01-01"),
      },
    ]);

    expect(stats.kpis).toEqual({
      total: 4,
      issuers: 2,
      latestYear: 2026,
      latestYearCount: 2,
      topIssuer: { name: "AWS", count: 2 },
    });
    expect(stats.byYear).toEqual([
      { year: "2024", count: 1 },
      { year: "2025", count: 0 },
      { year: "2026", count: 2 },
    ]);
    expect(stats.availableYears).toEqual([2026, 2024]);
    expect(stats.byIssuer).toEqual([
      { name: "AWS", count: 2 },
      { name: "Cisco", count: 1 },
      { name: "Other", count: 1 },
    ]);
  });

  it("caps issuers at 8 and breaks ties alphabetically", () => {
    const names = [
      "Vercel",
      "AWS",
      "Cisco",
      "Coursera",
      "DICT",
      "GitHub",
      "Google",
      "IBM",
      "Meta",
      "Oracle",
    ];
    const stats = buildCertificatesDashboard(
      names.map((n) => ({
        title: `${n} Certificate`,
        description: null,
        acquiredDate: utc("2026-01-01"),
        createdAt: utc("2026-01-01"),
      })),
    );

    expect(stats.byIssuer).toHaveLength(8);
    expect(stats.byIssuer.map((i) => i.name)).toEqual([
      "AWS",
      "Cisco",
      "Coursera",
      "DICT",
      "GitHub",
      "Google",
      "IBM",
      "Meta",
    ]);
    expect(stats.kpis.issuers).toBe(10);
    expect(stats.kpis.topIssuer).toEqual({ name: "AWS", count: 1 });
  });
});
