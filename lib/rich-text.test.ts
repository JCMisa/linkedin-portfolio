import { describe, expect, it } from "vitest";
import {
  normalizeRichTextHtml,
  parseAndSanitizeRichText,
  richTextToPlainText,
  sanitizeRichTextHtml,
} from "./rich-text";
import { richTextFieldSchema } from "./rich-text-schema";

describe("sanitizeRichTextHtml", () => {
  it("preserves allowlisted rich formatting and safe links", () => {
    const input =
      '<p>Hi, I build <strong>full-stack</strong> &amp; <em>AI</em> apps.</p><ul><li><u>Next.js</u></li><li><a href="https://example.com" class="evil" onclick="alert(1)">Portfolio</a></li></ul>';

    expect(sanitizeRichTextHtml(input)).toBe(
      '<p>Hi, I build <strong>full-stack</strong> &amp; <em>AI</em> apps.</p><ul><li><u>Next.js</u></li><li><a href="https://example.com" target="_blank" rel="noopener noreferrer">Portfolio</a></li></ul>',
    );
  });

  it("normalizes b/i to strong/em and strips all disallowed attributes", () => {
    const input =
      '<p style="color:red" data-x="1"><b>Bold</b> and <i onmouseover="evil()">italic</i></p>';

    expect(sanitizeRichTextHtml(input)).toBe(
      "<p><strong>Bold</strong> and <em>italic</em></p>",
    );
  });

  it("strips dangerous elements and executable URLs", () => {
    const xss =
      '<p>Hello<script>alert("xss")</script><style>body{display:none}</style><iframe src="https://evil.test">bad</iframe><svg><script>alert(2)</script></svg><img src="x" onerror="alert(3)"></p>';
    expect(sanitizeRichTextHtml(xss)).toBe("<p>Hello</p>");

    const evilLinks =
      '<p><a href="javascript:alert(1)">JS</a> <a href="java&#x09;script:alert(2)">TabJS</a> <a href="&#106;avascript:alert(3)">HexJS</a> <a href="data:text/html,<script>alert(4)</script>">Data</a> <a href="mailto:hi@example.com">Email</a></p>';
    expect(sanitizeRichTextHtml(evilLinks)).toBe(
      '<p>JS TabJS HexJS Data <a href="mailto:hi@example.com" target="_blank" rel="noopener noreferrer">Email</a></p>',
    );
  });

  it("strips HTML comments, repairs unclosed tags, and prevents nested links", () => {
    const input =
      '<!-- secret --><p>Intro <strong>bold<a href="https://a.com"><a href="https://b.com">nested</a></a>';
    expect(sanitizeRichTextHtml(input)).toBe(
      '<p>Intro <strong>bold<a href="https://a.com" target="_blank" rel="noopener noreferrer">nested</a></strong></p>',
    );
  });

  it("keeps escaped text entities safe without double-escaping", () => {
    const input = "<p>C# &lt;script&gt; &amp; .NET &lt;3</p>";
    expect(sanitizeRichTextHtml(input)).toBe(
      "<p>C# &lt;script&gt; &amp; .NET &lt;3</p>",
    );
    expect(richTextToPlainText(input)).toBe("C# <script> & .NET <3");
  });
});

describe("normalizeRichTextHtml", () => {
  it("converts legacy plain text paragraphs and line breaks into sanitized <p> blocks", () => {
    const legacy = "First paragraph\nline two\n\nSecond paragraph & more";
    expect(normalizeRichTextHtml(legacy)).toBe(
      "<p>First paragraph<br>line two</p><p>Second paragraph &amp; more</p>",
    );
  });

  it("keeps inline formatting when normalizing plain-text paragraphs", () => {
    const mixed =
      "First <strong>bold</strong>\n\nSecond<script>bad()</script> line";
    expect(normalizeRichTextHtml(mixed)).toBe(
      "<p>First <strong>bold</strong></p><p>Second line</p>",
    );
  });

  it("returns already block-structured HTML cleanly sanitized", () => {
    const html = '<p onclick="evil()">One</p><ol><li>Two</li></ol>';
    expect(normalizeRichTextHtml(html)).toBe("<p>One</p><ol><li>Two</li></ol>");
  });

  it("parses empty or whitespace-only markup to an empty AST", () => {
    expect(parseAndSanitizeRichText("<script>alert(1)</script>")).toEqual([]);
    expect(normalizeRichTextHtml("   \n\n  ")).toBe("");
  });
});

describe("richTextToPlainText", () => {
  it("strips HTML tags and preserves paragraph and list spacing", () => {
    const html =
      "<p>First <strong>item</strong></p><ul><li>Bullet one</li><li>Bullet two</li></ul>";
    expect(richTextToPlainText(html)).toBe(
      "First item\nBullet one\nBullet two",
    );
  });
});

describe("richTextFieldSchema", () => {
  const requiredSchema = richTextFieldSchema({
    label: "Description",
    required: true,
    maxPlain: 5000,
    maxHtml: 15000,
  });

  const optionalSchema = richTextFieldSchema({
    label: "Notes",
    required: false,
    maxPlain: 100,
    maxHtml: 200,
  });

  it("sanitizes valid HTML output and rejects empty HTML tags when required", () => {
    const valid = requiredSchema.safeParse(
      '<p onclick="evil()">Hello <b>world</b></p>',
    );
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toBe("<p>Hello <strong>world</strong></p>");
    }

    const emptyTags = requiredSchema.safeParse(
      "<p><br></p><script>alert(1)</script>",
    );
    expect(emptyTags.success).toBe(false);
  });

  it("normalizes empty HTML tags to an empty string when optional", () => {
    const emptyTags = optionalSchema.safeParse("<p><br></p>");
    expect(emptyTags.success).toBe(true);
    if (emptyTags.success) {
      expect(emptyTags.data).toBe("");
    }
  });

  it("enforces the plain-text character limit independently of markup", () => {
    const overPlain = `<p>${"a".repeat(5001)}</p>`;
    expect(requiredSchema.safeParse(overPlain).success).toBe(false);

    const withinPlainWithMarkup = `<p><strong>${"a".repeat(4990)}</strong></p>`;
    expect(requiredSchema.safeParse(withinPlainWithMarkup).success).toBe(true);
  });

  it("enforces the serialized HTML length bound", () => {
    const overHtml = `<p>${"<strong>a</strong>".repeat(20)}</p>`;
    expect(optionalSchema.safeParse(overHtml).success).toBe(false);
  });
});
