"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectFormDialog } from "@/features/projects/components/admin-dialogs";
import { useRefreshAdmin } from "../hooks";

/** Opens the project creator; /admin/posts re-renders after a save. */
export function AddProjectButton() {
  const refreshAdmin = useRefreshAdmin();
  return (
    <ProjectFormDialog
      context="project"
      onSaved={refreshAdmin}
      trigger={
        <Button type="button" size="sm">
          <PlusIcon aria-hidden />
          Add project
        </Button>
      }
    />
  );
}

/** Opens the project editor; the analytics page re-renders after a save. */
export function EditPostButton({ project }: { project: ProjectType }) {
  const refreshAdmin = useRefreshAdmin();
  return (
    <ProjectFormDialog
      project={project}
      onSaved={refreshAdmin}
      trigger={
        <Button type="button" variant="secondary" size="sm">
          <PencilIcon aria-hidden />
          Edit post
        </Button>
      }
    />
  );
}
