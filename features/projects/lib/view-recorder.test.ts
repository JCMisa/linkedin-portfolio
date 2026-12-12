import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectViews } from "@/db/schema";
import { closePool, withRollback } from "@/test/db";
import { seed } from "@/test/fixtures";

const mockCheckLimit = vi.fn();
const mockGetSessionUser = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

vi.mock("@/lib/auth", () => ({
  getSessionUser: () => mockGetSessionUser(),
}));

const { recordProjectView } = await import("./view-recorder");

afterAll(() => closePool());

beforeEach(() => {
  mockCheckLimit.mockReset();
  mockGetSessionUser.mockReset();
});

const reqWithUa = (ua: string, ip = "203.0.113.10") =>
  new NextRequest("https://example.com/projects/1", {
    headers: { "user-agent": ua, "x-vercel-forwarded-for": ip },
  });

describe("recordProjectView", () => {
  it("ignores bots without touching rate limit or database", () =>
    withRollback(async () => {
      const recorded = await recordProjectView(
        reqWithUa("Googlebot/2.1 (+http://www.google.com/bot.html)"),
        "00000000-0000-0000-0000-000000000001",
      );
      expect(recorded).toBe(false);
      expect(mockCheckLimit).not.toHaveBeenCalled();
      expect(mockGetSessionUser).not.toHaveBeenCalled();
    }));

  it("skips persistence when rate-limited", () =>
    withRollback(async (tx) => {
      const { project } = await seed(tx);
      mockCheckLimit.mockResolvedValueOnce({
        allowed: false,
        retryAfterSec: 60,
      });

      const recorded = await recordProjectView(
        reqWithUa("Mozilla/5.0 Chrome/131.0"),
        project.id,
      );
      expect(recorded).toBe(false);
      expect(mockGetSessionUser).not.toHaveBeenCalled();
      const rows = await tx
        .select()
        .from(ProjectViews)
        .where(eq(ProjectViews.projectId, project.id));
      expect(rows).toHaveLength(0);
    }));

  it("records anonymous and signed-in project impressions inside the transaction", () =>
    withRollback(async (tx) => {
      const { project, users } = await seed(tx);

      mockCheckLimit.mockResolvedValueOnce({ allowed: true, retryAfterSec: 0 });
      mockGetSessionUser.mockResolvedValueOnce(null);
      expect(
        await recordProjectView(
          reqWithUa("Mozilla/5.0 Chrome/131.0"),
          project.id,
        ),
      ).toBe(true);

      mockCheckLimit.mockResolvedValueOnce({ allowed: true, retryAfterSec: 0 });
      mockGetSessionUser.mockResolvedValueOnce({ id: users.alice.id });
      expect(
        await recordProjectView(
          reqWithUa("Mozilla/5.0 Firefox/133.0", "198.51.100.5"),
          project.id,
        ),
      ).toBe(true);

      const rows = await tx
        .select({ userId: ProjectViews.userId })
        .from(ProjectViews)
        .where(eq(ProjectViews.projectId, project.id));
      expect(rows.map((r) => r.userId)).toEqual([null, users.alice.id]);
    }));

  it("swallows database errors and logs without throwing", async () => {
    mockCheckLimit.mockResolvedValueOnce({ allowed: true, retryAfterSec: 0 });
    mockGetSessionUser.mockResolvedValueOnce(null);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Invalid project UUID triggers Postgres error inside db.insert
    const recorded = await recordProjectView(
      reqWithUa("Mozilla/5.0 Chrome/131.0"),
      "not-a-uuid",
    );
    expect(recorded).toBe(false);
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});
