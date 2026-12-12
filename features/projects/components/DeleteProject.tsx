"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { TrashIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { deleteProject } from "@/features/projects/actions/projects";
import { projectKeys } from "@/features/projects/hooks";
import { showConfetti } from "@/lib/confetti";
import { toast } from "sonner";
import { getActionError } from "@/lib/action-result";

const DeleteProject = ({
  project,
  redirectTo,
}: {
  project: ProjectType;
  /** Where to go afterwards, when deleting from the project's own page. */
  redirectTo?: string;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      const result = await deleteProject({ projectId: project.id });
      const error = getActionError(result);
      if (error) {
        toast.error(error);
      } else {
        showConfetti();
        setOpen(false);
        toast.success("Project deleted.");
        void queryClient.invalidateQueries({ queryKey: projectKeys.all });
        if (redirectTo) router.replace(redirectTo);
      }
    } catch {
      toast.error("Couldn't delete the project. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      preventAutoClose
      pending={isLoading}
      confirmLabel="Continue"
      trigger={
        <button
          type="button"
          aria-label="Delete project"
          title="Delete project"
          className="flex cursor-pointer items-center justify-center rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
        >
          <TrashIcon className="size-3.5" />
        </button>
      }
      title="Delete this project?"
      description="This action cannot be undone. This will permanently delete this project and remove related data from the servers."
      onConfirm={handleDelete}
    />
  );
};

export default DeleteProject;
