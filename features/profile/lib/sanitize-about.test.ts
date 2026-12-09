import { describe, expect, it } from "vitest";
import { aboutSchema } from "../schemas";
import {
  aboutHtmlToPlainText,
  normalizeAboutHtml,
  parseAndSanitizeAbout,
  sanitizeAboutHtml,
} from "./sanitize-about";

describe("sanitizeAboutHtml", () => {
  it("preserves allowlisted rich formatting and safe links", () => {
    const input =
      '<p>Hi, I build <strong>full-stack</strong> &amp; <em>AI</em> apps.</p><ul><li><u>Next.js</u></li><li><a href="https://example.com" class="evil" onclick="alert(1)">Portfolio</a></li></ul>';

    expect(sanitizeAboutHtml(input)).toBe(
      '<p>Hi, I build <strong>full-stack</strong> &amp; <em>AI</em> apps.</p><ul><li><u>Next.js</u></li><li><a href="https://example.com" target="_blank" rel="noopener noreferrer">Portfolio</a></li></ul>',
    );
  });

  it("normalizes b/i to strong/em and strips all disallowed attributes", () => {
    const input =
      '<p style="color:red" data-x="1"><b>Bold</b> and <i onmouseover="evil()">italic</i></p>';

    expect(sanitizeAboutHtml(input)).toBe(
      "<p><strong>Bold</strong> and <em>italic</em></p>",
    );
  });

  it("strips dangerous elements and executable URLs", () => {
    const xss =
      '<p>Hello<script>alert("xss")</script><style>body{display:none}</style><iframe src="https://evil.test">bad</iframe><svg><script>alert(2)</script></svg><img src="x" onerror="alert(3)"></p>';
    expect(sanitizeAboutHtml(xss)).toBe("<p>Hello</p>");

    const evilLinks =
      '<p><a href="javascript:alert(1)">JS</a> <a href="java&#x09;script:alert(2)">TabJS</a> <a href="&#106;avascript:alert(3)">HexJS</a> <a href="data:text/html,<script>alert(4)</script>">Data</a> <a href="mailto:hi@example.com">Email</a></p>';
    expect(sanitizeAboutHtml(evilLinks)).toBe(
      '<p>JS TabJS HexJS Data <a href="mailto:hi@example.com" target="_blank" rel="noopener noreferrer">Email</a></p>',
    );
  });

  it("strips HTML comments, repairs unclosed tags, and prevents nested links", () => {
    const input =
      '<!-- secret --><p>Intro <strong>bold<a href="https://a.com"><a href="https://b.com">nested</a></a>';
    expect(sanitizeAboutHtml(input)).toBe(
      '<p>Intro <strong>bold<a href="https://a.com" target="_blank" rel="noopener noreferrer">nested</a></strong></p>',
    );
  });

  it("keeps escaped text entities safe without double-escaping", () => {
    const input = "<p>C# &lt;script&gt; &amp; .NET &lt;3</p>";
    expect(sanitizeAboutHtml(input)).toBe(
      "<p>C# &lt;script&gt; &amp; .NET &lt;3</p>",
    );
    expect(aboutHtmlToPlainText(input)).toBe("C# <script> & .NET <3");
  });
});

describe("normalizeAboutHtml", () => {
  it("converts legacy plain text paragraphs and line breaks into sanitized <p> blocks", () => {
    const legacy = "First paragraph\nline two\n\nSecond paragraph & more";
    expect(normalizeAboutHtml(legacy)).toBe(
      "<p>First paragraph<br>line two</p><p>Second paragraph &amp; more</p>",
    );
  });

  it("keeps inline formatting when normalizing plain-text paragraphs", () => {
    const mixed =
      "First <strong>bold</strong>\n\nSecond<script>bad()</script> line";
    expect(normalizeAboutHtml(mixed)).toBe(
      "<p>First <strong>bold</strong></p><p>Second line</p>",
    );
  });

  it("returns already block-structured HTML cleanly sanitized", () => {
    const html = '<p onclick="evil()">One</p><ol><li>Two</li></ol>';
    expect(normalizeAboutHtml(html)).toBe("<p>One</p><ol><li>Two</li></ol>");
  });

  it("parses empty or whitespace-only markup to an empty AST", () => {
    expect(parseAndSanitizeAbout("<script>alert(1)</script>")).toEqual([]);
    expect(normalizeAboutHtml("   \n\n  ")).toBe("");
  });
});

describe("aboutSchema", () => {
  it("sanitizes valid HTML output and rejects empty HTML tags", () => {
    const valid = aboutSchema.safeParse({
      about: '<p onclick="evil()">Hello <b>world</b></p>',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.about).toBe("<p>Hello <strong>world</strong></p>");
    }

    const emptyTags = aboutSchema.safeParse({
      about: "<p><br></p><script>alert(1)</script>",
    });
    expect(emptyTags.success).toBe(false);
  });

  it("enforces the plain-text character limit independently of markup", () => {
    const overPlain = `<p>${"a".repeat(5001)}</p>`;
    expect(aboutSchema.safeParse({ about: overPlain }).success).toBe(false);

    const withinPlainWithMarkup = `<p><strong>${"a".repeat(4990)}</strong></p>`;
    expect(
      aboutSchema.safeParse({ about: withinPlainWithMarkup }).success,
    ).toBe(true);
  });
});
