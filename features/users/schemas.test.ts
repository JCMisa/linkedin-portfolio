import { describe, expect, it } from "vitest";
import { USER_HEADLINE_MAX } from "./constants";
import { headlineSchema } from "./schemas";

describe("headlineSchema", () => {
  it("trims valid headlines and keeps them", () => {
    expect(headlineSchema.parse({ headline: "  Staff Engineer  " })).toEqual({
      headline: "Staff Engineer",
    });
  });

  it("trims empty or whitespace-only strings to empty string", () => {
    expect(headlineSchema.parse({ headline: "" })).toEqual({ headline: "" });
    expect(headlineSchema.parse({ headline: "   " })).toEqual({
      headline: "",
    });
  });

  it("enforces USER_HEADLINE_MAX", () => {
    const ok = "a".repeat(USER_HEADLINE_MAX);
    expect(headlineSchema.parse({ headline: ok })).toEqual({ headline: ok });
    expect(
      headlineSchema.safeParse({ headline: "a".repeat(USER_HEADLINE_MAX + 1) })
        .success,
    ).toBe(false);
  });
});
