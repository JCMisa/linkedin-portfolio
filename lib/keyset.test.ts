import { describe, expect, it } from "vitest";
import {
  afterCursor,
  keysetPattern,
  relevantKeysetPattern,
  splitCursor,
  toPage,
  UUID_PATTERN,
} from "./keyset";

const SAMPLE_UUID = "550e8400-e29b-41d4-a716-446655440000";
const SAMPLE_TS = "2026-12-12T08:30:15.123456";

describe("keysetPattern and relevantKeysetPattern", () => {
  it("matches valid microsecond keyset cursors and rejects malformed ones", () => {
    const uuidCursor = keysetPattern(UUID_PATTERN);
    expect(uuidCursor.test(`${SAMPLE_TS}|${SAMPLE_UUID}`)).toBe(true);
    expect(uuidCursor.test(`${SAMPLE_TS}|${SAMPLE_UUID.toUpperCase()}`)).toBe(
      true,
    );
    expect(uuidCursor.test(`2026-12-12T08:30:15.123|${SAMPLE_UUID}`)).toBe(
      false,
    );
    expect(uuidCursor.test(`${SAMPLE_TS}|not-a-uuid`)).toBe(false);

    const relevant = relevantKeysetPattern(UUID_PATTERN);
    expect(relevant.test(`12|${SAMPLE_TS}|${SAMPLE_UUID}`)).toBe(true);
    expect(relevant.test(`-3|${SAMPLE_TS}|${SAMPLE_UUID}`)).toBe(true);
    expect(relevant.test(`1.5|${SAMPLE_TS}|${SAMPLE_UUID}`)).toBe(false);
  });
});

describe("splitCursor", () => {
  it("splits on the first pipe so composite keys keep inner pipes", () => {
    expect(splitCursor(`${SAMPLE_TS}|${SAMPLE_UUID}`)).toEqual({
      at: SAMPLE_TS,
      key: SAMPLE_UUID,
    });
    expect(splitCursor(`${SAMPLE_TS}|comment|${SAMPLE_UUID}`)).toEqual({
      at: SAMPLE_TS,
      key: `comment|${SAMPLE_UUID}`,
    });
  });
});

describe("afterCursor", () => {
  it("returns undefined without a cursor and returns a Drizzle SQL clause with one", () => {
    expect(afterCursor(undefined, "t", "id")).toBeUndefined();
    expect(afterCursor(`${SAMPLE_TS}|${SAMPLE_UUID}`, "t", "id")).toBeTruthy();
    expect(
      afterCursor(`${SAMPLE_TS}|42`, "t", "id", { idType: "int", dir: "asc" }),
    ).toBeTruthy();
  });
});

describe("toPage", () => {
  it("returns all items and null cursor when rows do not exceed limit", () => {
    const rows = [
      { id: "1", ts: "2026-12-12T00:00:00.000000" },
      { id: "2", ts: "2026-12-11T00:00:00.000000" },
    ];
    expect(toPage(rows, 2, (r) => `${r.ts}|${r.id}`)).toEqual({
      items: rows,
      nextCursor: null,
    });
  });

  it("slices to limit and encodes nextCursor from the last visible item", () => {
    const rows = [
      { id: "1", ts: "2026-12-12T00:00:00.000000" },
      { id: "2", ts: "2026-12-11T00:00:00.000000" },
      { id: "3", ts: "2026-12-10T00:00:00.000000" },
    ];
    expect(toPage(rows, 2, (r) => `${r.ts}|${r.id}`)).toEqual({
      items: rows.slice(0, 2),
      nextCursor: "2026-12-11T00:00:00.000000|2",
    });
  });
});
