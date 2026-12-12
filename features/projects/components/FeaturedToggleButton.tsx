"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StarIcon } from "lucide-react";
import { toast } from "sonner";
import { getActionError } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import { setProjectFeatured } from "../actions/projects";
import { projectKeys } from "../hooks";

interface FeaturedToggleButtonProps {
  project: {
    id: string;
    title: string;
    featured?: boolean;
  };
}

/** Owner quick action to pin or unpin a project in /profile's Featured row. */
export default function FeaturedToggleButton({
  project,
}: FeaturedToggleButtonProps) {
  const queryClient = useQueryClient();
  const propFeatured = Boolean(project.featured);
  const [override, setOverride] = useState<{
    from: boolean;
    value: boolean;
  } | null>(null);
  const [isPending, setIsPending] = useState(false);

  const isFeatured =
    override && override.from === propFeatured ? override.value : propFeatured;

  const toggle = async () => {
    if (isPending) return;
    const next = !isFeatured;
    setOverride({ from: propFeatured, value: next });
    setIsPending(true);
    try {
      const error = getActionError(
        await setProjectFeatured({ projectId: project.id, featured: next }),
      );
      if (error) {
        setOverride(null);
        toast.error(error);
        return;
      }
      toast.success(
        next
          ? `${project.title} featured.`
          : `Removed ${project.title} from featured.`,
      );
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    } catch {
      setOverride(null);
      toast.error("Couldn't update featured status. Please try again.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isPending}
      aria-pressed={isFeatured}
      aria-label={
        isFeatured ? `Unfeature ${project.title}` : `Feature ${project.title}`
      }
      title={isFeatured ? "Remove from featured" : "Feature on profile"}
      className={cn(
        "flex cursor-pointer items-center justify-center rounded-full p-1 transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
        isFeatured
          ? "text-primary"
          : "text-muted-foreground hover:text-primary",
      )}
    >
      <StarIcon
        className={cn("size-3.5", isFeatured && "fill-current")}
        aria-hidden
      />
    </button>
  );
}
