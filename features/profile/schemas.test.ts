import { describe, expect, it } from "vitest";
import { coreProfileSchema } from "./schemas";

const VALID_INPUT = {
  profileImg: "https://res.cloudinary.com/demo/image/upload/avatar.png",
  coverImg: null,
  name: "  John Carlo Misa  ",
  industryRole: "  Fullstack Developer  ",
  city: "San Pablo City",
  province: "Laguna",
  country: "Philippines",
  email: "john@example.com",
  contactNumber: "+63 912 345 6789",
  linkedinLink: "https://linkedin.com/in/jcm",
  portfolioLink: "https://jcm.dev",
  githubLink: "https://github.com/JCMisa",
  facebookLink: "",
  instagramLink: "",
  xLink: "",
  about: "<p>Fullstack builder focused on Next.js and AI systems.</p>",
};

describe("coreProfileSchema", () => {
  it("parses and trims a valid profile payload with nullable images", () => {
    const parsed = coreProfileSchema.parse(VALID_INPUT);
    expect(parsed.name).toBe("John Carlo Misa");
    expect(parsed.industryRole).toBe("Fullstack Developer");
    expect(parsed.coverImg).toBeNull();
  });

  it("rejects invalid email and malformed image URLs", () => {
    expect(
      coreProfileSchema.safeParse({ ...VALID_INPUT, email: "not-an-email" })
        .success,
    ).toBe(false);
    expect(
      coreProfileSchema.safeParse({ ...VALID_INPUT, profileImg: "not-a-url" })
        .success,
    ).toBe(false);
  });

  it("rejects blank name, industry role, or about rich text", () => {
    expect(
      coreProfileSchema.safeParse({ ...VALID_INPUT, name: "   " }).success,
    ).toBe(false);
    expect(
      coreProfileSchema.safeParse({ ...VALID_INPUT, industryRole: "" }).success,
    ).toBe(false);
    expect(
      coreProfileSchema.safeParse({ ...VALID_INPUT, about: "<p>   </p>" })
        .success,
    ).toBe(false);
  });
});
