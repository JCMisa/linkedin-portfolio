import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  getProjectById,
  getPublicPostStats,
} from "@/features/projects/queries";
import { renderProjectOgImage } from "@/lib/og-image";

/** Validates the project id, loads cached project + stats, and renders its OG card. */
export async function renderProjectOgImageById(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();

  const [project, stats] = await Promise.all([
    getProjectById(id),
    getPublicPostStats(id),
  ]);
  if (!project) notFound();

  return renderProjectOgImage(project, stats);
}
