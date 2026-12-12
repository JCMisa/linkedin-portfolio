import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getScrollBehavior,
  parseSamePageHash,
  scrollToElementById,
} from "./scroll-to-hash";

describe("parseSamePageHash", () => {
  it("extracts hash when href targets the active pathname", () => {
    expect(parseSamePageHash("/profile#skills", "/profile")).toBe("skills");
    expect(parseSamePageHash("/#top", "/")).toBe("top");
  });

  it("returns null for cross-page hashes or missing fragments", () => {
    expect(parseSamePageHash("/profile#skills", "/")).toBeNull();
    expect(parseSamePageHash("/profile#skills", "/projects")).toBeNull();
    expect(parseSamePageHash("/profile", "/profile")).toBeNull();
    expect(parseSamePageHash("/profile#", "/profile")).toBeNull();
  });
});

describe("scrollToElementById and getScrollBehavior", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses smooth scrolling when reduced motion is not preferred", () => {
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    const scrollIntoView = vi.fn();
    vi.stubGlobal("document", {
      getElementById: (id: string) =>
        id === "skills" ? { scrollIntoView } : null,
    });

    expect(getScrollBehavior()).toBe("smooth");
    expect(scrollToElementById("skills")).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(scrollToElementById("missing")).toBe(false);
  });

  it("uses auto (instant) scrolling when prefers-reduced-motion is reduce", () => {
    vi.stubGlobal("window", {
      matchMedia: (query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      }),
    });
    const scrollIntoView = vi.fn();
    vi.stubGlobal("document", {
      getElementById: (id: string) =>
        id === "skills" ? { scrollIntoView } : null,
    });

    expect(getScrollBehavior()).toBe("auto");
    expect(scrollToElementById("skills")).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
  });
});
