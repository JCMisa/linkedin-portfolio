import { InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export type SkillsType = {
  id: string;
  title: string;
  description: string;
  items: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type TopVoicesType = {
  id: string;
  name: string;
  profileImg: string;
  company: string;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ExperiencesType = {
  id: string;
  title: string;
  description: string;
  bannerImg: string;
  dateFrom: string;
  dateTo: string;
  createdAt: Date;
  updatedAt: Date;
};

export const Users = pgTable(
  "users",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: varchar("userId", { length: 255 }).notNull().unique(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    image: text("image"),
    role: varchar("role").default("user").notNull(),
    remainingContactReq: integer("remainingContactReq").default(3).notNull(),
    createdAt: timestamp("createdAt")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updatedAt")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [uniqueIndex("users_userId_idx").on(table.userId)],
);
export type UsersType = InferSelectModel<typeof Users>;

export const Projects = pgTable("projects", {
  id: uuid().defaultRandom().primaryKey(),
  title: varchar("title").notNull(),
  description: text("description"),
  image: text("image"),
  githubLink: text("githubLink"),
  liveLink: text("liveLink"),
  techStacks: text("techStacks")
    .array()
    .default(sql`'{}'::text[]`),
  category: varchar("category"), // tells which category is this project falls under? (tech | va | accounting)
  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});
export type ProjectsType = InferSelectModel<typeof Projects>;

export const Likes = pgTable("likes", {
  id: uuid().defaultRandom().primaryKey(),
  // who created the like
  userId: integer("userId")
    .notNull()
    .references(() => Users.id, { onDelete: "cascade" }),
  // what project did the user liked
  projectId: uuid("projectId")
    .notNull()
    .references(() => Projects.id, { onDelete: "cascade" }),

  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});
export type LikesType = InferSelectModel<typeof Likes>;

export const Comments = pgTable("comments", {
  id: uuid().defaultRandom().primaryKey(),
  content: text("content").notNull(),
  // who wrote the comment
  userId: integer("userId")
    .notNull()
    .references(() => Users.id, { onDelete: "cascade" }),
  // which project the comment belongs to
  projectId: uuid("projectId")
    .notNull()
    .references(() => Projects.id, { onDelete: "cascade" }),

  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});
export type CommentsType = InferSelectModel<typeof Comments>;

export const Certificates = pgTable("certificates", {
  id: uuid().defaultRandom().primaryKey(),
  title: varchar("title").notNull(),
  description: text("description"),
  image: text("image"),
  acquiredDate: timestamp("acquiredDate"),
  createdAt: timestamp("created_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at")
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});
export type CertificatesType = InferSelectModel<typeof Certificates>;

export const PersonalInfo = pgTable("personalInfo", {
  id: uuid().defaultRandom().primaryKey(),

  name: varchar("name").default("John Carlo S. Misa").notNull(),
  email: varchar("email").default("johncarlomisa399@gmail.com").notNull(),
  city: varchar("city").default("San Pablo City").notNull(),
  province: varchar("province").default("Laguna").notNull(),
  country: varchar("country").default("Philippines").notNull(),

  contactNumber: varchar("contactNumber").notNull(),
  industryRole: varchar("industryRole").notNull(),

  profileImg: text("profileImg"),
  coverImg: text("coverImg"),
  itResumeLink: text("itResumeLink").notNull(),
  vaResumeLink: text("vaResumeLink").notNull(),
  linkedinLink: text("linkedinLink").notNull(),
  portfolioLink: text("portfolioLink").notNull(),
  githubLink: text("githubLink").notNull(),
  facebookLink: text("facebookLink").notNull(),
  instagramLink: text("instagramLink").notNull(),
  xLink: text("xLink").notNull(),
  about: text("about").notNull(),

  skills: jsonb("skills")
    .$type<SkillsType[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  topVoices: jsonb("topVoices")
    .$type<TopVoicesType[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  experiences: jsonb("experiences")
    .$type<ExperiencesType[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  services: jsonb("services")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
});
export type PersonalInfoType = InferSelectModel<typeof PersonalInfo>;

export const ContactInquiries = pgTable("contact_inquiries", {
  id: uuid("id").defaultRandom().primaryKey(),

  // The signed-in user who made the call (null for rows created before v3)
  userId: integer("userId").references(() => Users.id, {
    onDelete: "set null",
  }),

  // Extracted Info
  visitorName: varchar("visitor_name").default("Guest"),
  email: varchar("email"),
  phoneNumber: varchar("phone_number"),
  purpose: text("purpose"), // Project, Job, General, etc.

  // Meta
  summary: text("summary"), // AI generated summary
  rawTranscript: jsonb("raw_transcript").notNull(), // The full conversation logs

  // Status tracking for you (the owner)
  isReviewed: boolean("is_reviewed").default(false), // Have you seen this?
  actionTaken: varchar("action_taken").default("pending"), // pending, emailed, called

  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export type ContactInquiryType = typeof ContactInquiries.$inferSelect;

/**
 * Visitor feedback, moderated by the owner. One entry per user: editing it
 * sends it back to "pending". Only "approved" rows are shown publicly.
 */
export const Feedback = pgTable(
  "feedback",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    message: text("message").notNull(),
    // Optional "Role at Company" shown under the name
    headline: varchar("headline", { length: 80 }),
    status: varchar("status", { length: 16 })
      .$type<"pending" | "approved" | "rejected">()
      .default("pending")
      .notNull(),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("feedback_userId_idx").on(table.userId),
    index("feedback_status_idx").on(table.status),
    check("feedback_rating_range", sql`${table.rating} between 1 and 5`),
    check(
      "feedback_status_valid",
      sql`${table.status} in ('pending', 'approved', 'rejected')`,
    ),
  ],
);
export type FeedbackType = InferSelectModel<typeof Feedback>;

/**
 * Downloadable resumes, managed by the owner. Each one is either an uploaded
 * PDF (Cloudinary) or an external link. Exactly one can be the default (the
 * one linked from the home page); the partial unique index enforces it.
 */
export const Resumes = pgTable(
  "resumes",
  {
    id: uuid().defaultRandom().primaryKey(),
    title: varchar("title", { length: 80 }).notNull(),
    // URL segment (/resume/<slug>), set once at creation so links stay stable
    slug: varchar("slug", { length: 80 }).notNull(),
    source: varchar("source", { length: 8 })
      .$type<"upload" | "link">()
      .notNull(),
    url: text("url").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("resumes_slug_idx").on(table.slug),
    uniqueIndex("resumes_one_default_idx")
      .on(table.isDefault)
      .where(sql`${table.isDefault}`),
    check("resumes_source_valid", sql`${table.source} in ('upload', 'link')`),
  ],
);
export type ResumeType = InferSelectModel<typeof Resumes>;

/**
 * One row per counted resume view or download (see app/resume/[slug]).
 * userId is set when a signed-in visitor opens it; anonymous otherwise.
 */
export const ResumeDownloads = pgTable(
  "resume_downloads",
  {
    id: uuid().defaultRandom().primaryKey(),
    resumeId: uuid("resume_id")
      .notNull()
      .references(() => Resumes.id, { onDelete: "cascade" }),
    action: varchar("action", { length: 8 })
      .$type<"view" | "download">()
      .default("download")
      .notNull(),
    userId: integer("userId").references(() => Users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("resume_downloads_created_idx").on(table.createdAt),
    index("resume_downloads_resume_idx").on(table.resumeId),
    check(
      "resume_downloads_action_valid",
      sql`${table.action} in ('view', 'download')`,
    ),
  ],
);
export type ResumeDownloadType = InferSelectModel<typeof ResumeDownloads>;

/**
 * Messages sent from the contact form by signed-in visitors. The owner moves
 * them through new → in_progress → resolved; the sender sees the status.
 * Deleted with the user (their own data).
 */
export const Concerns = pgTable(
  "concerns",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    // Where the owner should reply (defaults to the account email)
    email: varchar("email", { length: 255 }).notNull(),
    topic: varchar("topic", { length: 16 })
      .$type<"project" | "job" | "collaboration" | "question" | "other">()
      .notNull(),
    subject: varchar("subject", { length: 120 }).notNull(),
    message: text("message").notNull(),
    status: varchar("status", { length: 16 })
      .$type<"new" | "in_progress" | "resolved">()
      .default("new")
      .notNull(),
    resolvedAt: timestamp("resolved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("concerns_user_idx").on(table.userId),
    index("concerns_status_idx").on(table.status),
    index("concerns_created_idx").on(table.createdAt),
    check(
      "concerns_topic_valid",
      sql`${table.topic} in ('project', 'job', 'collaboration', 'question', 'other')`,
    ),
    check(
      "concerns_status_valid",
      sql`${table.status} in ('new', 'in_progress', 'resolved')`,
    ),
  ],
);
export type ConcernType = InferSelectModel<typeof Concerns>;
