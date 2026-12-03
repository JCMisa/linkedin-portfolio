import { describe, expect, it } from "vitest";
import { detectedSource, normalizeLanguage, readerLanguage } from "./language";

describe("normalizeLanguage", () => {
  it.each([
    ["en-US", "en"],
    ["es-419", "es"],
    ["ja", "ja"],
    ["tl", "fil"],
    ["fil-PH", "fil"],
    ["zh-CN", "zh"],
    ["zh-TW", "zh-Hant"],
    ["zh-Hant", "zh-Hant"],
  ])("%s → %s", (tag, expected) => {
    expect(normalizeLanguage(tag)).toBe(expected);
  });
});

describe("detectedSource", () => {
  it("takes a confident first guess", () => {
    expect(detectedSource([{ detectedLanguage: "tl", confidence: 0.9 }])).toBe(
      "fil",
    );
  });

  it("gives up on weak, undetermined or missing guesses", () => {
    expect(
      detectedSource([{ detectedLanguage: "es", confidence: 0.2 }]),
    ).toBeNull();
    expect(
      detectedSource([{ detectedLanguage: "und", confidence: 1 }]),
    ).toBeNull();
    expect(detectedSource([])).toBeNull();
  });
});

describe("readerLanguage", () => {
  it("follows the page's translation first", () => {
    expect(readerLanguage("ja", "es-ES")).toBe("ja");
  });

  it("uses the visitor's own language when it isn't English", () => {
    expect(readerLanguage(null, "es-ES")).toBe("es");
  });

  it("offers nothing to an English reader of the English page", () => {
    expect(readerLanguage(null, "en-GB")).toBeNull();
  });
});
