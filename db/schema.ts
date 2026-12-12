import { InferSelectModel, sql, type SQL } from "drizzle-orm";
import {
  type AnyPgColumn,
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
// Relative import: drizzle-kit doesn't resolve the "@/" alias.
import {
  REACTION_TYPES,
  SHARE_CHANNELS,
  type ReactionType,
  type ShareChannel,
} from "../features/projects/constants";
import { CHAT_OUTCOMES, type ChatOutcome } from "../features/chatbot/constants";

/** `col in ('a', 'b', …)` for a CHECK constraint over a constant list. */
function inList(column: AnyPgColumn, values: readonly string[]): SQL {
  return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`;
}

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
  company?: string;
  description: string;
  bannerImg: string;
  dateFrom: string;
  dateTo: string;
  skills?: string[];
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
    // Optional one-line bio shown under the member's name in comments
    headline: varchar("headline", { length: 120 }),
    role: varchar("role").default("user").notNull(),
    remainingContactReq: integer("remainingContactReq").default(3).notNull(),
    // when this person last opened the bell: "unread" means newer than this
    notificationsSeenAt: timestamp("notificationsSeenAt"),
    createdAt: timestamp("createdAt")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updatedAt")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("users_userId_idx").on(table.userId),
    // the activity feed reads each source newest first
    index("users_created_idx").on(table.createdAt),
  ],
);
export type UsersType = InferSelectModel<typeof Users>;

export const Projects = pgTable(
  "projects",
  {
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
    featured: boolean("featured").default(false).notNull(),
    createdAt: timestamp("created_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updated_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("projects_created_id_idx").on(table.createdAt, table.id),
    index("projects_featured_created_idx").on(table.featured, table.createdAt),
    index("projects_category_created_idx").on(table.category, table.createdAt),
  ],
);
export type ProjectsType = InferSelectModel<typeof Projects>;

/**
 * Post reactions. The table keeps its old name; code and UI call them
 * reactions. One per user per project: changing it updates `type`.
 */
export const Likes = pgTable(
  "likes",
  {
    id: uuid().defaultRandom().primaryKey(),
    // who reacted
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    // which project they reacted to
    projectId: uuid("projectId")
      .notNull()
      .references(() => Projects.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 16 })
      .$type<ReactionType>()
      .default("like")
      .notNull(),

    createdAt: timestamp("created_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updated_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("likes_user_project_idx").on(table.userId, table.projectId),
    index("likes_project_type_idx").on(table.projectId, table.type),
    index("likes_project_created_idx").on(table.projectId, table.createdAt),
    index("likes_created_idx").on(table.createdAt),
    check("likes_type_valid", inList(table.type, REACTION_TYPES)),
  ],
);
export type LikesType = InferSelectModel<typeof Likes>;

/**
 * Comments and their replies. Replies are one level deep: `parentId` always
 * points at a top-level comment of the same project (the actions enforce
 * that). A comment has text, one attachment (image or GIF), or both.
 */
export const Comments = pgTable(
  "comments",
  {
    id: uuid().defaultRandom().primaryKey(),
    // '' when the comment is only an image or a GIF
    content: text("content").notNull(),
    // who wrote the comment
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    // which project the comment belongs to
    projectId: uuid("projectId")
      .notNull()
      .references(() => Projects.id, { onDelete: "cascade" }),
    // the top-level comment this replies to (null = top level)
    parentId: uuid("parentId").references((): AnyPgColumn => Comments.id, {
      onDelete: "cascade",
    }),
    // the comment this reply answers, which may itself be a reply
    replyToId: uuid("replyToId").references((): AnyPgColumn => Comments.id, {
      onDelete: "set null",
    }),

    // Cloudinary image in the jcm/comments/ folder
    imageUrl: text("imageUrl"),
    imagePublicId: text("imagePublicId"),
    // GIPHY GIF (media*.giphy.com URL, never re-hosted)
    gifUrl: text("gifUrl"),
    gifId: varchar("gifId", { length: 64 }),

    editedAt: timestamp("edited_at"),
    // set by the owner; the text is withheld from everyone else
    hiddenAt: timestamp("hidden_at"),

    createdAt: timestamp("created_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updated_at")
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    // top-level list (parentId is null) and per-project counts
    index("comments_project_parent_created_idx").on(
      table.projectId,
      table.parentId,
      table.createdAt,
    ),
    // replies of one comment, oldest first
    index("comments_parent_created_idx").on(table.parentId, table.createdAt),
    index("comments_reply_to_idx").on(table.replyToId),
    index("comments_user_created_idx").on(table.userId, table.createdAt),
    index("comments_hidden_idx")
      .on(table.hiddenAt)
      .where(sql`${table.hiddenAt} is not null`),
    index("comments_created_idx").on(table.createdAt),
    check(
      "comments_not_empty",
      sql`${table.content} <> '' or ${table.imageUrl} is not null or ${table.gifUrl} is not null`,
    ),
    check(
      "comments_one_attachment",
      sql`${table.imageUrl} is null or ${table.gifUrl} is null`,
    ),
    check(
      "comments_image_pair",
      sql`(${table.imageUrl} is null) = (${table.imagePublicId} is null)`,
    ),
    check(
      "comments_gif_pair",
      sql`(${table.gifUrl} is null) = (${table.gifId} is null)`,
    ),
  ],
);
export type CommentsType = InferSelectModel<typeof Comments>;

/** Reactions on comments and replies. One per user per comment. */
export const CommentReactions = pgTable(
  "comment_reactions",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    commentId: uuid("commentId")
      .notNull()
      .references(() => Comments.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 16 }).$type<ReactionType>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("comment_reactions_user_comment_idx").on(
      table.userId,
      table.commentId,
    ),
    index("comment_reactions_comment_type_idx").on(table.commentId, table.type),
    index("comment_reactions_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    check("comment_reactions_type_valid", inList(table.type, REACTION_TYPES)),
  ],
);
export type CommentReactionType = InferSelectModel<typeof CommentReactions>;

/**
 * `@mentions` inside a comment or reply. Synced on write so the mentions
 * notification query only reads verified participant mentions.
 */
export const CommentMentions = pgTable(
  "comment_mentions",
  {
    id: uuid().defaultRandom().primaryKey(),
    commentId: uuid("commentId")
      .notNull()
      .references(() => Comments.id, { onDelete: "cascade" }),
    mentionedUserId: integer("mentionedUserId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("comment_mentions_comment_user_idx").on(
      table.commentId,
      table.mentionedUserId,
    ),
    index("comment_mentions_user_created_idx").on(
      table.mentionedUserId,
      table.createdAt,
    ),
  ],
);
export type CommentMentionType = InferSelectModel<typeof CommentMentions>;

/**
 * Per-item notification read markers for a signed-in user. An item is unread
 * when newer than `Users.notificationsSeenAt` and absent from this table.
 */
export const NotificationReads = pgTable(
  "notification_reads",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    notificationId: varchar("notificationId", { length: 160 }).notNull(),
    readAt: timestamp("read_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("notification_reads_user_notification_idx").on(
      table.userId,
      table.notificationId,
    ),
    index("notification_reads_user_read_idx").on(table.userId, table.readAt),
  ],
);
export type NotificationReadType = InferSelectModel<typeof NotificationReads>;

/**
 * One row per share of a project. userId is set when a signed-in visitor
 * shares; anonymous shares count toward totals but never show in the
 * activity line.
 */
export const ProjectShares = pgTable(
  "project_shares",
  {
    id: uuid().defaultRandom().primaryKey(),
    projectId: uuid("projectId")
      .notNull()
      .references(() => Projects.id, { onDelete: "cascade" }),
    userId: integer("userId").references(() => Users.id, {
      onDelete: "cascade",
    }),
    channel: varchar("channel", { length: 16 }).$type<ShareChannel>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("project_shares_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("project_shares_user_created_idx").on(table.userId, table.createdAt),
    index("project_shares_created_idx").on(table.createdAt),
    check(
      "project_shares_channel_valid",
      inList(table.channel, SHARE_CHANNELS),
    ),
  ],
);
export type ProjectShareType = InferSelectModel<typeof ProjectShares>;

/**
 * One row per counted unique project impression (see POST /api/projects/[id]/view).
 * `userId` is set when a signed-in visitor views the post; anonymous otherwise.
 */
export const ProjectViews = pgTable(
  "project_views",
  {
    id: uuid().defaultRandom().primaryKey(),
    projectId: uuid("projectId")
      .notNull()
      .references(() => Projects.id, { onDelete: "cascade" }),
    userId: integer("userId").references(() => Users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("project_views_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("project_views_created_idx").on(table.createdAt),
  ],
);
export type ProjectViewType = InferSelectModel<typeof ProjectViews>;

export const Certificates = pgTable(
  "certificates",
  {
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
  },
  (table) => [index("certificates_acquired_idx").on(table.acquiredDate)],
);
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

export const ContactInquiries = pgTable(
  "contact_inquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // The signed-in user who made the call (null for rows created before v3).
    // Their own data: deleted with their account, like their messages.
    userId: integer("userId").references(() => Users.id, {
      onDelete: "cascade",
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
  },
  (table) => [
    index("contact_inquiries_created_idx").on(table.createdAt),
    index("contact_inquiries_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);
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
    index("feedback_updated_idx").on(table.updatedAt),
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

/**
 * One row per non-owner chatbot turn on /contact/assistant. Used for owner
 * chatbot analytics and member self-service history deletion.
 */
export const ChatLogs = pgTable(
  "chat_logs",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: integer("userId")
      .notNull()
      .references(() => Users.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    outcome: varchar("outcome", { length: 24 }).$type<ChatOutcome>().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("chat_logs_user_created_idx").on(table.userId, table.createdAt),
    index("chat_logs_outcome_created_idx").on(table.outcome, table.createdAt),
    index("chat_logs_created_idx").on(table.createdAt),
    check("chat_logs_outcome_valid", inList(table.outcome, CHAT_OUTCOMES)),
  ],
);
export type ChatLogType = InferSelectModel<typeof ChatLogs>;
