import { describe, expect, it } from "vitest";
import { signInHref, withReturn } from "./sign-in-href";

describe("signInHref", () => {
  it("remembers a page, its query and its hash", () => {
    expect(signInHref("/projects/abc?comment=1")).toBe(
      "/sign-in?redirect_url=%2Fprojects%2Fabc%3Fcomment%3D1",
    );
    expect(signInHref("/profile#feedback")).toBe(
      "/sign-in?redirect_url=%2Fprofile%23feedback",
    );
  });

  it("adds nothing for the feed or an auth page", () => {
    expect(signInHref("/")).toBe("/sign-in");
    expect(signInHref("/sign-up")).toBe("/sign-in");
    expect(signInHref("/sign-in/factor-one")).toBe("/sign-in");
  });

  it("drops addresses outside the site", () => {
    expect(signInHref("https://example.com")).toBe("/sign-in");
    expect(signInHref("//example.com")).toBe("/sign-in");
    expect(signInHref("/\\example.com")).toBe("/sign-in");
    expect(signInHref("/profile\nLocation: evil")).toBe("/sign-in");
  });

  it("passes a return address on between the auth pages", () => {
    expect(withReturn("/sign-up", "http://localhost:3000/contact")).toBe(
      "/sign-up?redirect_url=http%3A%2F%2Flocalhost%3A3000%2Fcontact",
    );
    expect(withReturn("/sign-up", null)).toBe("/sign-up");
  });
});
