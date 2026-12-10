import { z } from "zod";
import { richTextToPlainText, sanitizeRichTextHtml } from "./rich-text";
import {
  RICH_TEXT_DEFAULT_MAX_HTML,
  RICH_TEXT_DEFAULT_MAX_PLAIN,
} from "./rich-text-constants";

export interface RichTextFieldOptions {
  label: string;
  required?: boolean;
  maxPlain?: number;
  maxHtml?: number;
}

/**
 * Builds a Zod string schema that sanitizes rich-text HTML, normalizes
 * markup-only empty input to `""`, and enforces plain-text and HTML bounds.
 */
export function richTextFieldSchema({
  label,
  required = true,
  maxPlain = RICH_TEXT_DEFAULT_MAX_PLAIN,
  maxHtml = RICH_TEXT_DEFAULT_MAX_HTML,
}: RichTextFieldOptions) {
  return z
    .string()
    .transform((value) => {
      const sanitized = sanitizeRichTextHtml(value);
      return richTextToPlainText(sanitized).length === 0 ? "" : sanitized;
    })
    .refine((value) => !required || richTextToPlainText(value).length > 0, {
      message: `${label} can't be empty`,
    })
    .refine((value) => richTextToPlainText(value).length <= maxPlain, {
      message: `${label} must be ${maxPlain} characters or fewer`,
    })
    .refine((value) => value.length <= maxHtml, {
      message: `${label} formatting is too long`,
    });
}
