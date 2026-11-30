import { z } from "zod";
import { RESUME_TITLE_MAX, RESUMES_MAX } from "./constants";

const resumeItemSchema = z
  .object({
    id: z.uuid().optional(),
    title: z
      .string()
      .trim()
      .min(1, "Give this resume a title.")
      .max(RESUME_TITLE_MAX, `Keep it under ${RESUME_TITLE_MAX} characters.`),
    source: z.enum(["upload", "link"]),
    url: z.string().trim(),
    isDefault: z.boolean(),
  })
  .superRefine((item, ctx) => {
    if (item.source === "upload") {
      if (!item.url) {
        ctx.addIssue({
          code: "custom",
          path: ["url"],
          message: "Upload a PDF.",
        });
      } else if (!item.url.startsWith("https://res.cloudinary.com/")) {
        ctx.addIssue({
          code: "custom",
          path: ["url"],
          message: "Upload the PDF again.",
        });
      }
      return;
    }
    const ok = z.url({ protocol: /^https$/ }).safeParse(item.url).success;
    if (!ok) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "Paste a full https:// link.",
      });
    }
  });

export const saveResumesSchema = z.object({
  resumes: z
    .array(resumeItemSchema)
    .max(RESUMES_MAX, `Up to ${RESUMES_MAX} resumes.`)
    .refine((list) => list.filter((r) => r.isDefault).length <= 1, {
      message: "Only one resume can be the default.",
    }),
});
export type SaveResumesInput = z.input<typeof saveResumesSchema>;
