import { renderProjectOgImageById } from "@/features/projects/lib/og";
import { ogImageAlt, ogImageSize } from "@/lib/og-image";

export const alt = ogImageAlt;
export const size = ogImageSize;
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return renderProjectOgImageById(id);
}
