import { RICH_TEXT_ALLOWED_PROTOCOLS } from "./rich-text-constants";

export type RichTextMarkTag = "strong" | "em" | "u";
export type RichTextContainerTag = "p" | "ul" | "ol" | "li";
export type RichTextTagName = RichTextMarkTag | RichTextContainerTag | "a";

export type RichTextNode =
  | { type: "text"; text: string }
  | { type: "br" }
  | {
      type: "element";
      tag: RichTextMarkTag | RichTextContainerTag;
      children: RichTextNode[];
    }
  | { type: "element"; tag: "a"; href: string; children: RichTextNode[] };

type OpenFrame =
  | { tag: RichTextMarkTag | RichTextContainerTag; children: RichTextNode[] }
  | { tag: "a"; href: string; children: RichTextNode[] };

const HTML_VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const DROP_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "svg",
  "object",
  "embed",
  "noscript",
  "template",
  "math",
  "textarea",
  "title",
]);

const BLOCK_TAGS = new Set(["p", "ul", "ol", "li"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Decodes common HTML entities cleanly without touching invalid sequences. */
function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g,
    (match, entity: string) => {
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        const code = Number.parseInt(entity.slice(2), 16);
        return isSafeCodePoint(code) ? String.fromCodePoint(code) : match;
      }
      if (entity.startsWith("#")) {
        const code = Number.parseInt(entity.slice(1), 10);
        return isSafeCodePoint(code) ? String.fromCodePoint(code) : match;
      }
      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    },
  );
}

function isSafeCodePoint(code: number): boolean {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff;
}

/** Escapes text and attribute values for canonical HTML serialization. */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Validates an `<a href>` target, rejecting `javascript:`, `data:`, etc. */
function sanitizeHref(rawHref: string): string | null {
  const decoded = decodeHtmlEntities(rawHref)
    .replace(/[\u0000-\u001f\u007f]+/g, "")
    .trim();
  if (!decoded) return null;
  if (RICH_TEXT_ALLOWED_PROTOCOLS.test(decoded)) {
    return decoded;
  }
  return null;
}

/** Extracts `href` from a raw HTML attribute string, handling quoted/unquoted values. */
function extractHrefAttribute(rawAttrs: string): string | null {
  let i = 0;
  while (i < rawAttrs.length) {
    while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i++;
    const nameStart = i;
    while (i < rawAttrs.length && /[^\s=/>]/.test(rawAttrs[i])) i++;
    const attrName = rawAttrs.slice(nameStart, i).toLowerCase();
    while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i++;

    let attrValue = "";
    if (rawAttrs[i] === "=") {
      i++;
      while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i++;
      const quote = rawAttrs[i];
      if (quote === '"' || quote === "'") {
        i++;
        const valStart = i;
        while (i < rawAttrs.length && rawAttrs[i] !== quote) i++;
        attrValue = rawAttrs.slice(valStart, i);
        if (rawAttrs[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < rawAttrs.length && !/[\s>]/.test(rawAttrs[i])) i++;
        attrValue = rawAttrs.slice(valStart, i);
      }
    }

    if (attrName === "href") {
      return sanitizeHref(attrValue);
    }
  }
  return null;
}

/** Finds the closing `>` of a tag, respecting single- and double-quoted attributes. */
function findTagEnd(html: string, ltIndex: number): number {
  let quote: '"' | "'" | null = null;
  for (let i = ltIndex + 1; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i;
    }
  }
  return -1;
}

function normalizeTagName(raw: string): RichTextTagName | null {
  switch (raw) {
    case "b":
    case "strong":
      return "strong";
    case "i":
    case "em":
      return "em";
    case "u":
      return "u";
    case "p":
    case "ul":
    case "ol":
    case "li":
    case "a":
      return raw;
    default:
      return null;
  }
}

function appendText(target: RichTextNode[], raw: string) {
  const text = decodeHtmlEntities(raw);
  if (!text) return;
  const last = target[target.length - 1];
  if (last?.type === "text") {
    last.text += text;
  } else {
    target.push({ type: "text", text });
  }
}

function commitFrame(frame: OpenFrame, parentChildren: RichTextNode[]) {
  if (frame.tag === "a") {
    parentChildren.push({
      type: "element",
      tag: "a",
      href: frame.href,
      children: frame.children,
    });
  } else {
    parentChildren.push({
      type: "element",
      tag: frame.tag,
      children: frame.children,
    });
  }
}

/**
 * Parses arbitrary HTML into a sanitized AST of allowlisted rich-text nodes.
 * Strips `<script>`, `<style>`, `<iframe>`, event attributes, unsafe URLs, and
 * unallowlisted elements while repairing unclosed tags cleanly.
 */
export function parseAndSanitizeRichText(raw: string): RichTextNode[] {
  const clean = raw.replace(/<!--[\s\S]*?-->/g, "");
  const root: RichTextNode[] = [];
  const openFrames: OpenFrame[] = [];
  const droppedTagStack: string[] = [];

  const currentChildren = () =>
    openFrames.length > 0 ? openFrames[openFrames.length - 1].children : root;

  const closeTag = (tag: RichTextTagName) => {
    for (let idx = openFrames.length - 1; idx >= 0; idx--) {
      if (openFrames[idx].tag === tag) {
        while (openFrames.length > idx) {
          const popped = openFrames.pop()!;
          commitFrame(popped, currentChildren());
        }
        return;
      }
    }
  };

  let cursor = 0;
  while (cursor < clean.length) {
    const lt = clean.indexOf("<", cursor);
    if (lt === -1) {
      if (droppedTagStack.length === 0) {
        appendText(currentChildren(), clean.slice(cursor));
      }
      break;
    }

    if (lt > cursor && droppedTagStack.length === 0) {
      appendText(currentChildren(), clean.slice(cursor, lt));
    }

    const nextChar = clean[lt + 1];
    if (!nextChar || !/[a-zA-Z/]/.test(nextChar)) {
      if (droppedTagStack.length === 0) {
        appendText(currentChildren(), "<");
      }
      cursor = lt + 1;
      continue;
    }

    const gt = findTagEnd(clean, lt);
    if (gt === -1) {
      if (droppedTagStack.length === 0) {
        appendText(currentChildren(), clean.slice(lt));
      }
      break;
    }

    const inner = clean.slice(lt + 1, gt).trim();
    cursor = gt + 1;

    const isClosing = inner.startsWith("/");
    const tagBody = isClosing ? inner.slice(1).trim() : inner;
    const match = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(tagBody);
    if (!match) continue;

    const rawTag = match[1].toLowerCase();
    const rawAttrs = tagBody.slice(match[0].length);
    const selfClosing = rawAttrs.trimEnd().endsWith("/");

    if (droppedTagStack.length > 0) {
      if (isClosing) {
        const matchIdx = droppedTagStack.lastIndexOf(rawTag);
        if (matchIdx !== -1) droppedTagStack.length = matchIdx;
      } else if (!selfClosing && !HTML_VOID_TAGS.has(rawTag)) {
        if (DROP_CONTENT_TAGS.has(rawTag)) droppedTagStack.push(rawTag);
      }
      continue;
    }

    if (DROP_CONTENT_TAGS.has(rawTag)) {
      if (!isClosing && !selfClosing && !HTML_VOID_TAGS.has(rawTag)) {
        droppedTagStack.push(rawTag);
      }
      continue;
    }

    if (rawTag === "br") {
      if (!isClosing) currentChildren().push({ type: "br" });
      continue;
    }

    const normalized = normalizeTagName(rawTag);
    if (!normalized) continue;

    if (isClosing) {
      closeTag(normalized);
      continue;
    }

    if (normalized === "a") {
      const alreadyInLink = openFrames.some((frame) => frame.tag === "a");
      const href = alreadyInLink ? null : extractHrefAttribute(rawAttrs);
      if (href && !selfClosing) {
        openFrames.push({ tag: "a", href, children: [] });
      }
      continue;
    }

    if (!selfClosing) {
      openFrames.push({ tag: normalized, children: [] });
    }
  }

  while (openFrames.length > 0) {
    const popped = openFrames.pop()!;
    commitFrame(popped, currentChildren());
  }

  return root;
}

/** Serializes sanitized `RichTextNode[]` back into canonical, safe HTML. */
export function serializeRichTextNodes(nodes: RichTextNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return escapeHtml(node.text);
      if (node.type === "br") return "<br>";
      const children = serializeRichTextNodes(node.children);
      if (node.tag === "a") {
        return `<a href="${escapeHtml(node.href)}" target="_blank" rel="noopener noreferrer">${children}</a>`;
      }
      return `<${node.tag}>${children}</${node.tag}>`;
    })
    .join("");
}

/** Sanitizes rich-text HTML for safe persistence and display. */
export function sanitizeRichTextHtml(raw: string): string {
  return serializeRichTextNodes(parseAndSanitizeRichText(raw));
}

function hasBlockTags(nodes: RichTextNode[]): boolean {
  return nodes.some((node) => {
    if (node.type !== "element") return false;
    return BLOCK_TAGS.has(node.tag) || hasBlockTags(node.children);
  });
}

function wrapInlineNodesInParagraphs(nodes: RichTextNode[]): RichTextNode[] {
  const paragraphs: RichTextNode[][] = [[]];

  const pushNode = (node: RichTextNode) => {
    paragraphs[paragraphs.length - 1].push(node);
  };

  for (const node of nodes) {
    if (node.type === "br") {
      pushNode(node);
      continue;
    }
    if (node.type !== "text") {
      pushNode(node);
      continue;
    }
    const normalizedText = node.text.replace(/\r\n?/g, "\n");
    const blocks = normalizedText.split(/\n{2,}/);
    blocks.forEach((block, blockIndex) => {
      if (blockIndex > 0) {
        paragraphs.push([]);
      }
      const lines = block.split("\n");
      lines.forEach((line, lineIndex) => {
        if (lineIndex > 0) pushNode({ type: "br" });
        if (line) pushNode({ type: "text", text: line });
      });
    });
  }

  return paragraphs
    .map((items) => trimParagraphEdges(items))
    .filter((items) => items.length > 0)
    .map((children) => ({
      type: "element" as const,
      tag: "p" as const,
      children,
    }));
}

function trimParagraphEdges(nodes: RichTextNode[]): RichTextNode[] {
  const copy = nodes.map((n) => ({ ...n }));
  while (copy.length > 0) {
    const first = copy[0];
    if (first.type === "br") {
      copy.shift();
      continue;
    }
    if (first.type === "text") {
      first.text = first.text.trimStart();
      if (!first.text) {
        copy.shift();
        continue;
      }
    }
    break;
  }
  while (copy.length > 0) {
    const last = copy[copy.length - 1];
    if (last.type === "br") {
      copy.pop();
      continue;
    }
    if (last.type === "text") {
      last.text = last.text.trimEnd();
      if (!last.text) {
        copy.pop();
        continue;
      }
    }
    break;
  }
  return copy;
}

/**
 * Normalizes either existing plain-text DB content or HTML rich text into
 * canonical, sanitized HTML paragraphs for both rendering and Tiptap loading.
 */
export function normalizeRichTextHtml(raw: string): string {
  const parsed = parseAndSanitizeRichText(raw);
  if (parsed.length === 0) return "";

  if (!hasBlockTags(parsed)) {
    return serializeRichTextNodes(wrapInlineNodesInParagraphs(parsed));
  }

  return serializeRichTextNodes(parsed);
}

function extractPlainTextFromNodes(nodes: RichTextNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return node.text;
      if (node.type === "br") return "\n";
      const inner = extractPlainTextFromNodes(node.children);
      if (
        node.tag === "p" ||
        node.tag === "li" ||
        node.tag === "ul" ||
        node.tag === "ol"
      ) {
        return `${inner}\n`;
      }
      return inner;
    })
    .join("");
}

/** Extracts visible plain text from raw or serialized rich-text content. */
export function richTextToPlainText(raw: string): string {
  return extractPlainTextFromNodes(parseAndSanitizeRichText(raw))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
