import { z } from "zod";
import { richTextFieldSchema } from "@/lib/rich-text-schema";
import {
  CERTIFICATE_DESCRIPTION_MAX_HTML,
  CERTIFICATE_DESCRIPTION_MAX_PLAIN,
  CERTIFICATES_PAGE_SIZE,
} from "./constants";

export const certificateInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: richTextFieldSchema({
    label: "Description",
    required: true,
    maxPlain: CERTIFICATE_DESCRIPTION_MAX_PLAIN,
    maxHtml: CERTIFICATE_DESCRIPTION_MAX_HTML,
  }),
  imageUrl: z.url({ message: "Upload a certificate image" }),
  acquiredDate: z.coerce.date({ message: "Pick the date you earned it" }),
});
export type CertificateInput = z.input<typeof certificateInputSchema>;

export const updateCertificateSchema = certificateInputSchema.extend({
  id: z.uuid(),
});

export const certificateIdSchema = z.object({ certificateId: z.uuid() });

/** GET /api/certificates?q&year&cursor&limit (cursor = "<timestamp>|<uuid>"). */
export const certificatesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  year: z.coerce.number().int().min(1970).max(2100).optional(),
  cursor: z
    .string()
    .regex(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\|[0-9a-f-]{36}$/i,
      "Invalid cursor",
    )
    .optional(),
  limit: z.coerce.number().int().min(1).max(24).default(CERTIFICATES_PAGE_SIZE),
});
export type CertificatesQuery = z.output<typeof certificatesQuerySchema>;
