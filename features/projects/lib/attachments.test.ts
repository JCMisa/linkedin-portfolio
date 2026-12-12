import { describe, expect, it } from "vitest";
import { normalizeGifQuery } from "../constants";
import { parseCommentImage, parseGif } from "./attachments";

const CLOUD = "mycloud";
const good = {
  url: "https://res.cloudinary.com/mycloud/image/upload/v1733000000/jcm/comments/abc_123.webp",
  publicId: "jcm/comments/abc_123",
};

describe("parseCommentImage", () => {
  it("accepts an upload in our cloud's comments folder", () => {
    expect(parseCommentImage(good, CLOUD)).toEqual({
      imageUrl: good.url,
      imagePublicId: good.publicId,
    });
    // Without a version segment too
    const noVersion = {
      ...good,
      url: "https://res.cloudinary.com/mycloud/image/upload/jcm/comments/abc_123.png",
    };
    expect(parseCommentImage(noVersion, CLOUD)).not.toBeNull();
  });

  it.each([
    ["another cloud", { ...good, url: good.url.replace("mycloud", "evil") }],
    [
      "another folder",
      {
        url: good.url.replace("jcm/comments/", "jcm/projects/"),
        publicId: "jcm/projects/abc_123",
      },
    ],
    [
      "a public id that doesn't match the URL",
      { ...good, publicId: "jcm/comments/other" },
    ],
    [
      "another host",
      { ...good, url: good.url.replace("res.cloudinary.com", "evil.com") },
    ],
    ["plain http", { ...good, url: good.url.replace("https:", "http:") }],
    [
      "an SVG",
      { url: good.url.replace(".webp", ".svg"), publicId: good.publicId },
    ],
    [
      "a transformation in the path",
      { ...good, url: good.url.replace("upload/", "upload/e_blur/") },
    ],
    ["a query string", { ...good, url: `${good.url}?x=1` }],
    [
      "credentials in the URL",
      { ...good, url: good.url.replace("https://", "https://a:b@") },
    ],
    [
      "path tricks",
      {
        ...good,
        url: good.url.replace("jcm/comments/", "jcm/comments/../projects/"),
      },
    ],
    ["not a URL", { ...good, url: "javascript:alert(1)" }],
  ])("rejects %s", (_name, input) => {
    expect(parseCommentImage(input, CLOUD)).toBeNull();
  });
});

describe("parseGif", () => {
  const gif = {
    id: "3o7TKSjRrfIPjeiVyM",
    url: "https://media2.giphy.com/media/v1.Y2lkPTc5/3o7TKSjRrfIPjeiVyM/200.gif?cid=79&rid=200.gif&ct=g",
  };

  it("accepts GIPHY media and drops the query string", () => {
    expect(parseGif(gif)).toEqual({
      gifUrl:
        "https://media2.giphy.com/media/v1.Y2lkPTc5/3o7TKSjRrfIPjeiVyM/200.gif",
      gifId: gif.id,
    });
    expect(
      parseGif({
        ...gif,
        url: "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.webp",
      }),
    ).not.toBeNull();
  });

  it.each([
    [
      "another host",
      { ...gif, url: gif.url.replace("media2.giphy.com", "evil.com") },
    ],
    [
      "a look-alike host",
      {
        ...gif,
        url: gif.url.replace("media2.giphy.com", "media2.giphy.com.evil.com"),
      },
    ],
    [
      "giphy.com pages",
      { ...gif, url: "https://giphy.com/gifs/3o7TKSjRrfIPjeiVyM" },
    ],
    ["http", { ...gif, url: gif.url.replace("https:", "http:") }],
    ["a URL without the id", { ...gif, id: "somethingElse1" }],
    ["an id with symbols", { ...gif, id: "../x" }],
    [
      "not an image file",
      {
        ...gif,
        url: "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/page.html",
      },
    ],
    [
      "a port",
      { ...gif, url: gif.url.replace("giphy.com/", "giphy.com:8443/") },
    ],
  ])("rejects %s", (_name, input) => {
    expect(parseGif(input)).toBeNull();
  });
});

describe("normalizeGifQuery", () => {
  it("gives one spelling per search, so repeats share a cache entry", () => {
    expect(normalizeGifQuery("  Cat   Memes ")).toBe("cat memes");
    expect(normalizeGifQuery("CAT")).toBe(normalizeGifQuery("cat "));
    expect(normalizeGifQuery("")).toBe("");
    expect(normalizeGifQuery("x".repeat(80))).toHaveLength(50);
  });
});
