import { z } from "zod";
import { richTextFieldSchema } from "@/lib/rich-text-schema";
import {
  ABOUT_MAX_HTML_LENGTH,
  ABOUT_MAX_PLAIN_LENGTH,
  EXPERIENCE_DESCRIPTION_MAX_HTML,
  EXPERIENCE_DESCRIPTION_MAX_PLAIN,
} from "./constants";

/** Dates inside JSON columns arrive as Date or ISO string; store as ISO string. */
const jsonDate = z.union([z.date(), z.string()]).transform((v) => new Date(v));

/** Free-text link fields (kept lenient: existing data may lack a protocol). */
const link = z.string().trim().max(500);

export const imageUrlSchema = z.object({
  imageUrl: z.url().nullable(),
});

export const nameSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
});

export const industryRoleSchema = z.object({
  industryRole: z.string().trim().min(1, "Role is required").max(150),
});

export const contactInfoSchema = z.object({
  city: z.string().trim().max(100),
  province: z.string().trim().max(100),
  country: z.string().trim().max(100),
  email: z.email("Enter a valid email"),
  contactNumber: z.string().trim().max(30),
  linkedinLink: link,
  portfolioLink: link,
  githubLink: link,
  facebookLink: link,
  instagramLink: link,
  xLink: link,
});
export type ContactInfoInput = z.input<typeof contactInfoSchema>;

export const aboutSchema = z.object({
  about: richTextFieldSchema({
    label: "About",
    required: true,
    maxPlain: ABOUT_MAX_PLAIN_LENGTH,
    maxHtml: ABOUT_MAX_HTML_LENGTH,
  }),
});

export const coreProfileSchema = z.object({
  profileImg: z.url().nullable(),
  coverImg: z.url().nullable(),
  ...nameSchema.shape,
  ...industryRoleSchema.shape,
  ...contactInfoSchema.shape,
  ...aboutSchema.shape,
});
export type CoreProfileInput = z.input<typeof coreProfileSchema>;

export const servicesSchema = z.object({
  services: z.array(z.string().trim().min(1).max(100)).max(50),
});

/** Experience dates are stored as "yyyy-MM-dd" strings; "" = not set. */
const isoDay = z.union([
  z.literal(""),
  z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Use a valid date"),
]);

export const experienceSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(1, "Title is required").max(200),
    company: z.string().trim().max(150).optional(),
    description: richTextFieldSchema({
      label: "Description",
      required: false,
      maxPlain: EXPERIENCE_DESCRIPTION_MAX_PLAIN,
      maxHtml: EXPERIENCE_DESCRIPTION_MAX_HTML,
    }),
    bannerImg: z.string().trim().max(1000),
    dateFrom: isoDay,
    dateTo: isoDay, // "" means "Present"
    skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    createdAt: jsonDate,
    updatedAt: jsonDate,
  })
  .refine((e) => !e.dateFrom || !e.dateTo || e.dateTo >= e.dateFrom, {
    message: "End date can't be before the start date",
    path: ["dateTo"],
  });
export type ExperienceInput = z.input<typeof experienceSchema>;
export const experiencesSchema = z.object({
  experiences: z.array(experienceSchema).max(100),
});

export const skillCategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Category title is required").max(100),
  description: z.string().trim().max(1000),
  items: z.array(z.string().trim().min(1).max(100)).max(100),
  createdAt: jsonDate,
  updatedAt: jsonDate,
});
export const skillsSchema = z.object({
  skills: z.array(skillCategorySchema).max(50),
});

export const testimonialSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Name is required").max(100),
  profileImg: z.string().trim().max(1000),
  company: z.string().trim().max(150),
  comment: z.string().trim().min(1, "Testimonial can't be empty").max(2000),
  createdAt: jsonDate,
  updatedAt: jsonDate,
});
export const testimonialsSchema = z.object({
  topVoices: z.array(testimonialSchema).max(50),
});
