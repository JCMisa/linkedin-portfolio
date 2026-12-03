import { describe, expect, it } from "vitest";
import { runPool, shouldTranslate, splitWhitespace } from "./text";

describe("splitWhitespace", () => {
  it("keeps the spacing around the words", () => {
    expect(splitWhitespace("  See more\n")).toEqual({
      lead: "  ",
      core: "See more",
      trail: "\n",
    });
  });

  it("handles text with no spacing and all spacing", () => {
    expect(splitWhitespace("Share")).toEqual({
      lead: "",
      core: "Share",
      trail: "",
    });
    expect(splitWhitespace("   ").core).toBe("");
  });
});

describe("shouldTranslate", () => {
  it.each(["Comment", "See more", "Web Developer at Apex Suite AI", "Hi"])(
    "translates %j",
    (text) => expect(shouldTranslate(text)).toBe(true),
  );

  it.each([
    "",
    "a",
    "45",
    "9+",
    "12/03/2026",
    "·",
    "🚀",
    "https://jcm-portfolio.vercel.app/profile",
    "www.example.com",
    "someone@example.com",
    "#nextjs",
    "#react #typescript",
    "@john",
    "v3",
    "10k",
    "3D",
  ])("skips %j", (text) => expect(shouldTranslate(text)).toBe(false));
});

describe("runPool", () => {
  it("runs every item, never more than the limit at once", async () => {
    let running = 0;
    let most = 0;
    const done: number[] = [];
    await runPool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      done.push(n);
      running--;
    });
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(most).toBe(3);
  });

  it("keeps going after a failure and reports it", async () => {
    const done: number[] = [];
    const errors: unknown[] = [];
    await runPool(
      [1, 2, 3],
      2,
      async (n) => {
        if (n === 2) throw new Error("no");
        done.push(n);
      },
      (e) => errors.push(e),
    );
    expect(done).toEqual([1, 3]);
    expect(errors).toHaveLength(1);
  });

  it("does nothing for an empty list", async () => {
    await expect(runPool([], 4, async () => {})).resolves.toBeUndefined();
  });
});
