import { afterEach, describe, expect, it, vi } from "vitest";

const mockEnv: { GITHUB_TOKEN?: string } = { GITHUB_TOKEN: "ghp_test_token" };

vi.mock("@/lib/env", () => ({
  env: mockEnv,
}));

const { getGitHubContributions, parseGitHubUsername, toGitHubContributions } =
  await import("./github-contributions");

afterEach(() => {
  mockEnv.GITHUB_TOKEN = "ghp_test_token";
  vi.restoreAllMocks();
});

describe("parseGitHubUsername", () => {
  it("extracts username from full GitHub URLs and falls back safely", () => {
    expect(parseGitHubUsername("https://github.com/octocat")).toBe("octocat");
    expect(parseGitHubUsername("https://github.com/JCMisa/")).toBe("JCMisa");
    expect(parseGitHubUsername("@handle")).toBe("handle");
    expect(parseGitHubUsername(null)).toBe("JCMisa");
  });
});

describe("toGitHubContributions", () => {
  it("maps rolling calendar, months, daily counts, and selectable years", () => {
    const overview = {
      data: {
        user: {
          contributionsCollection: {
            contributionYears: [2026, 2025, 2024, 2023, 2022],
            contributionCalendar: {
              totalContributions: 1372,
              months: [{ name: "Dec", totalWeeks: 4 }],
              weeks: [
                {
                  contributionDays: [
                    {
                      date: "2026-12-06",
                      contributionCount: 0,
                      contributionLevel: "NONE",
                    },
                    {
                      date: "2026-12-07",
                      contributionCount: 2,
                      contributionLevel: "FIRST_QUARTILE",
                    },
                    {
                      date: "2026-12-08",
                      contributionCount: 5,
                      contributionLevel: "SECOND_QUARTILE",
                    },
                    {
                      date: "2026-12-09",
                      contributionCount: 9,
                      contributionLevel: "THIRD_QUARTILE",
                    },
                    {
                      date: "2026-12-10",
                      contributionCount: 15,
                      contributionLevel: "FOURTH_QUARTILE",
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    };

    const parsed = toGitHubContributions("JCMisa", overview, {
      "2026": {
        totalContributions: 850,
        months: [{ name: "Jan", totalWeeks: 4 }],
        weeks: [
          {
            contributionDays: [
              {
                date: "2026-01-01",
                contributionCount: 3,
                contributionLevel: "SECOND_QUARTILE",
              },
            ],
          },
        ],
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.series).toHaveLength(2);
    expect(parsed!.series[0]).toMatchObject({
      key: "last",
      label: "Last year",
      periodLabel: "in the last year",
      totalContributions: 1372,
      months: [{ name: "Dec", totalWeeks: 4 }],
    });
    expect(parsed!.series[0].weeks[0]).toEqual([
      { date: "2026-12-06", count: 0, level: 0 },
      { date: "2026-12-07", count: 2, level: 1 },
      { date: "2026-12-08", count: 5, level: 2 },
      { date: "2026-12-09", count: 9, level: 3 },
      { date: "2026-12-10", count: 15, level: 4 },
    ]);
    expect(parsed!.series[1]).toMatchObject({
      key: "2026",
      label: "2026",
      periodLabel: "in 2026",
      totalContributions: 850,
    });
  });

  it("returns null when calendar data is missing", () => {
    expect(
      toGitHubContributions("JCMisa", { data: { user: null } }),
    ).toBeNull();
  });
});

describe("getGitHubContributions", () => {
  it("returns null when GITHUB_TOKEN is not set", async () => {
    mockEnv.GITHUB_TOKEN = undefined;
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(
      getGitHubContributions("https://github.com/JCMisa"),
    ).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("handles HTTP errors gracefully by returning null", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );
    await expect(
      getGitHubContributions("https://github.com/JCMisa"),
    ).resolves.toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
