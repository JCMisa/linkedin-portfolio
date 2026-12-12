import { describe, expect, it } from "vitest";
import { isBotRequest, visitorHash } from "./visitor";

describe("isBotRequest", () => {
  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "WhatsApp/2.23.20.0 A",
    "Slackbot-LinkExpanding 1.0",
    "Discordbot/2.0",
    "HeadlessChrome/120.0.0.0",
    "curl/8.7.1",
    "python-requests/2.31.0",
  ])("identifies bot or preview user-agent: %s", (ua) => {
    expect(isBotRequest(new Headers({ "user-agent": ua }))).toBe(true);
  });

  it("allows regular browser and empty user-agents", () => {
    expect(
      isBotRequest(
        new Headers({
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        }),
      ),
    ).toBe(false);
    expect(isBotRequest(new Headers())).toBe(false);
  });
});

describe("visitorHash", () => {
  it("returns a stable 32-char hex SHA-256 prefix", () => {
    const first = visitorHash(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.10" }),
    );
    const second = visitorHash(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.10" }),
    );
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(first).toBe(second);
  });

  it("prefers x-vercel-forwarded-for > x-real-ip > x-forwarded-for first hop", () => {
    const canonical = visitorHash(
      new Headers({ "x-vercel-forwarded-for": "198.51.100.1" }),
    );
    const overriddenByPlatform = visitorHash(
      new Headers({
        "x-vercel-forwarded-for": "198.51.100.1, 10.0.0.1",
        "x-real-ip": "203.0.113.99",
        "x-forwarded-for": "203.0.113.88, 10.0.0.2",
      }),
    );
    expect(overriddenByPlatform).toBe(canonical);

    const fromRealIp = visitorHash(
      new Headers({
        "x-real-ip": " 203.0.113.99 ",
        "x-forwarded-for": "203.0.113.88",
      }),
    );
    expect(fromRealIp).toBe(
      visitorHash(new Headers({ "x-vercel-forwarded-for": "203.0.113.99" })),
    );

    const fromForwardedFor = visitorHash(
      new Headers({ "x-forwarded-for": "203.0.113.88, 10.0.0.2" }),
    );
    expect(fromForwardedFor).toBe(
      visitorHash(new Headers({ "x-vercel-forwarded-for": "203.0.113.88" })),
    );
    expect(fromForwardedFor).not.toBe(fromRealIp);
  });

  it("falls back cleanly when no IP header is present", () => {
    const empty = visitorHash(new Headers());
    expect(empty).toMatch(/^[0-9a-f]{32}$/);
    expect(empty).not.toBe(
      visitorHash(new Headers({ "x-vercel-forwarded-for": "198.51.100.1" })),
    );
  });
});
