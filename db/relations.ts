import { relations } from "drizzle-orm";
import {
  CommentMentions,
  CommentReactions,
  Comments,
  Likes,
  NotificationReads,
  ProjectShares,
  Projects,
  Users,
} from "./schema";

// Relations power Drizzle's relational query API (db.query.*).
// They don't affect migrations — drizzle-kit only reads db/schema.ts.

// Relations for the Users table
export const userRelations = relations(Users, ({ many }) => ({
  // A user can react to many projects (the likes table holds reactions)
  likes: many(Likes),
  // A user can write many comments across projects
  comments: many(Comments),
  commentReactions: many(CommentReactions),
  commentMentions: many(CommentMentions),
  notificationReads: many(NotificationReads),
  shares: many(ProjectShares),
}));

// Relations for the Projects table
export const projectRelations = relations(Projects, ({ many }) => ({
  // A project can have many reactions
  likes: many(Likes),
  // A project can have many comments from many users
  comments: many(Comments),
  shares: many(ProjectShares),
}));

// Relations for the Likes (post reactions) table
export const likeRelations = relations(Likes, ({ one }) => ({
  user: one(Users, {
    fields: [Likes.userId],
    references: [Users.id],
  }),
  project: one(Projects, {
    fields: [Likes.projectId],
    references: [Projects.id],
  }),
}));

// Relations for the Comments table
export const commentRelations = relations(Comments, ({ one, many }) => ({
  // A comment belongs to one user
  user: one(Users, {
    fields: [Comments.userId],
    references: [Users.id],
  }),
  // A comment belongs to one project
  project: one(Projects, {
    fields: [Comments.projectId],
    references: [Projects.id],
  }),
  // A reply belongs to one top-level comment
  parent: one(Comments, {
    fields: [Comments.parentId],
    references: [Comments.id],
    relationName: "comment_replies",
  }),
  // A top-level comment can have many replies
  replies: many(Comments, { relationName: "comment_replies" }),
  reactions: many(CommentReactions),
  mentions: many(CommentMentions),
}));

export const commentReactionRelations = relations(
  CommentReactions,
  ({ one }) => ({
    user: one(Users, {
      fields: [CommentReactions.userId],
      references: [Users.id],
    }),
    comment: one(Comments, {
      fields: [CommentReactions.commentId],
      references: [Comments.id],
    }),
  }),
);

export const commentMentionRelations = relations(
  CommentMentions,
  ({ one }) => ({
    comment: one(Comments, {
      fields: [CommentMentions.commentId],
      references: [Comments.id],
    }),
    mentionedUser: one(Users, {
      fields: [CommentMentions.mentionedUserId],
      references: [Users.id],
    }),
  }),
);

export const notificationReadRelations = relations(
  NotificationReads,
  ({ one }) => ({
    user: one(Users, {
      fields: [NotificationReads.userId],
      references: [Users.id],
    }),
  }),
);

export const projectShareRelations = relations(ProjectShares, ({ one }) => ({
  project: one(Projects, {
    fields: [ProjectShares.projectId],
    references: [Projects.id],
  }),
  user: one(Users, {
    fields: [ProjectShares.userId],
    references: [Users.id],
  }),
}));
