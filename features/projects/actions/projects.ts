"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { Projects } from "@/db/schema";
import { deleteImage, deleteReplacedImage } from "@/lib/cloudinary";
import { ActionError } from "@/lib/errors";
import { sanitizeRichTextHtml } from "@/lib/rich-text";
import { adminActionClient } from "@/lib/safe-action";
import { commentImagesOfProject } from "../lib/comment-writes";
import {
  COMMENTS_TAG,
  LIKES_TAG,
  PROJECTS_TAG,
  projectTag,
  SHARES_TAG,
} from "../queries";
import {
  projectIdSchema,
  projectInputSchema,
  setProjectFeaturedSchema,
  updateProjectSchema,
} from "../schemas";

const toRow = (input: {
  title: string;
  description: string;
  imageUrl: string;
  githubUrl: string | null;
  liveUrl: string | null;
  category: string;
  techStacks: string[];
  featured: boolean;
}) => ({
  title: input.title,
  description: sanitizeRichTextHtml(input.description),
  image: input.imageUrl,
  githubLink: input.githubUrl,
  liveLink: input.liveUrl,
  category: input.category,
  techStacks: input.techStacks,
  featured: input.featured,
});

export const addProject = adminActionClient
  .inputSchema(projectInputSchema)
  .action(async ({ parsedInput }) => {
    const [row] = await db
      .insert(Projects)
      .values(toRow(parsedInput))
      .returning({ id: Projects.id, title: Projects.title });

    updateTag(PROJECTS_TAG);
    return row;
  });

export const updateProject = adminActionClient
  .inputSchema(updateProjectSchema)
  .action(async ({ parsedInput: { id, ...input } }) => {
    const [current] = await db
      .select({ image: Projects.image })
      .from(Projects)
      .where(eq(Projects.id, id))
      .limit(1);
    if (!current) throw new ActionError("Project not found.");

    const [row] = await db
      .update(Projects)
      .set({ ...toRow(input), updatedAt: new Date() })
      .where(eq(Projects.id, id))
      .returning({ id: Projects.id, title: Projects.title });

    await deleteReplacedImage(current.image, input.imageUrl);
    updateTag(PROJECTS_TAG);
    updateTag(projectTag(id));
    return row;
  });

export const setProjectFeatured = adminActionClient
  .inputSchema(setProjectFeaturedSchema)
  .action(async ({ parsedInput: { projectId, featured } }) => {
    const [row] = await db
      .update(Projects)
      .set({ featured, updatedAt: new Date() })
      .where(eq(Projects.id, projectId))
      .returning({
        id: Projects.id,
        title: Projects.title,
        featured: Projects.featured,
      });
    if (!row) throw new ActionError("Project not found.");

    updateTag(PROJECTS_TAG);
    updateTag(projectTag(projectId));
    return row;
  });

export const deleteProject = adminActionClient
  .inputSchema(projectIdSchema)
  .action(async ({ parsedInput: { projectId } }) => {
    // Read before the cascade removes the comment rows
    const commentImages = await commentImagesOfProject(projectId);

    const [deleted] = await db
      .delete(Projects)
      .where(eq(Projects.id, projectId))
      .returning({ id: Projects.id, image: Projects.image });
    if (!deleted) throw new ActionError("Project not found.");

    await deleteImage(deleted.image);
    if (commentImages.length > 0) {
      after(() => Promise.all(commentImages.map(deleteImage)));
    }
    updateTag(PROJECTS_TAG);
    updateTag(LIKES_TAG);
    updateTag(COMMENTS_TAG);
    updateTag(SHARES_TAG);
    return { id: deleted.id };
  });
