import { describe, expect, it } from "vitest";
import { EDGE_FADE_CLASS, getEdgeFadeDirection } from "./edge-fade";

describe("getEdgeFadeDirection", () => {
  it("returns none when neither direction can scroll", () => {
    expect(getEdgeFadeDirection(false, false)).toBe("none");
    expect(EDGE_FADE_CLASS.none).toBe("");
  });

  it("returns right when only next content is available", () => {
    expect(getEdgeFadeDirection(false, true)).toBe("right");
    expect(EDGE_FADE_CLASS.right).toContain("black_88%,transparent");
  });

  it("returns left when only previous content is available", () => {
    expect(getEdgeFadeDirection(true, false)).toBe("left");
    expect(EDGE_FADE_CLASS.left).toContain("transparent,black_12%");
  });

  it("returns both when content overflows on both sides", () => {
    expect(getEdgeFadeDirection(true, true)).toBe("both");
    expect(EDGE_FADE_CLASS.both).toContain(
      "transparent,black_12%,black_88%,transparent",
    );
  });
});
