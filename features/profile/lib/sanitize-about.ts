export type {
  RichTextContainerTag as AboutContainerTag,
  RichTextMarkTag as AboutMarkTag,
  RichTextNode as AboutNode,
  RichTextTagName as AboutTagName,
} from "@/lib/rich-text";
export {
  normalizeRichTextHtml as normalizeAboutHtml,
  parseAndSanitizeRichText as parseAndSanitizeAbout,
  richTextToPlainText as aboutHtmlToPlainText,
  sanitizeRichTextHtml as sanitizeAboutHtml,
  serializeRichTextNodes as serializeAboutNodes,
} from "@/lib/rich-text";
