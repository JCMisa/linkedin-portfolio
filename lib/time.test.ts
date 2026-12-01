import { describe, expect, it } from "vitest";
import { formatMonthYear, timeAgo } from "./time";

describe("timeAgo", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms), now);
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  it.each([
    [0, "now"],
    [30_000, "now"],
    [-5 * MIN, "now"], // a clock slightly behind the server
    [5 * MIN, "5m"],
    [59 * MIN, "59m"],
    [3 * HOUR, "3h"],
    [2 * DAY, "2d"],
    [7 * DAY, "1w"],
    [29 * DAY, "4w"],
    [45 * DAY, "1mo"],
    [400 * DAY, "1y"],
  ])("%i ms ago → %s", (ms, expected) => {
    expect(ago(ms)).toBe(expected);
  });

  it("accepts ISO strings (JSON dates)", () => {
    expect(timeAgo("2026-11-30T12:00:00Z", now)).toBe("1d");
  });
});

describe("formatMonthYear", () => {
  it("prints the UTC month, whatever the local zone", () => {
    expect(formatMonthYear("2026-03-01T00:30:00Z")).toBe("Mar 2026");
  });
});
