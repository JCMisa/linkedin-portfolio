"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { EditIcon, PlusIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { EditorDialog } from "@/components/forms/EditorDialog";
import { ImageUploadField } from "@/components/forms/ImageUploadField";
import { RichTextEditor } from "@/components/forms/RichTextEditor";
import { TagInput } from "@/components/forms/TagInput";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { applyActionResult } from "@/lib/form-errors";
import { showConfetti } from "@/lib/confetti";
import { normalizeRichTextHtml } from "@/lib/rich-text";
import { useQueryClient } from "@tanstack/react-query";
import { addProject, updateProject } from "../actions/projects";
import { PROJECT_DESCRIPTION_MAX_PLAIN } from "../constants";
import { projectKeys } from "../hooks";
import {
  PROJECT_CATEGORIES,
  projectInputSchema,
  type ProjectCategory,
  type ProjectInput,
} from "../schemas";

type ProjectOutput = z.output<typeof projectInputSchema>;

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  software: "Software Development",
  virtual: "Virtual Assistance",
  others: "Others",
};

const toFormValues = (project?: ProjectType): ProjectInput => ({
  title: project?.title ?? "",
  description: normalizeRichTextHtml(project?.description ?? ""),
  imageUrl: project?.image ?? "",
  githubUrl: project?.githubLink ?? "",
  liveUrl: project?.liveLink ?? "",
  // Empty until chosen; zod reports "Select a category" on submit
  category: (project?.category ?? undefined) as ProjectCategory,
  techStacks: project?.techStacks ?? [],
  featured: project?.featured ?? false,
});

const FORM_COPY = {
  project: {
    addTitle: "Add new project",
    addDescription: "Fill in the details to publish a new project.",
    addTriggerLabel: "Add project",
    addSubmit: "Create project",
    titlePlaceholder: "Project title",
    descriptionPlaceholder: "What did you build?",
    imageLabel: "Project image",
    featuredDescription:
      "Show this project in the Featured carousel on your profile page.",
  },
  post: {
    addTitle: "Add post",
    addDescription: "Fill in the details to publish a new post.",
    addTriggerLabel: "Add post",
    addSubmit: "Create post",
    titlePlaceholder: "Post title",
    descriptionPlaceholder: "What do you want to talk about?",
    imageLabel: "Post image",
    featuredDescription:
      "Show this post in the Featured carousel on your profile page.",
  },
} as const;

/** Create a project/post (no `project` prop) or edit an existing one. */
export default function ProjectFormDialog({
  project,
  context = "project",
  trigger,
  onSaved,
}: {
  project?: ProjectType;
  /** Copy context when adding from `/projects` vs the home feed. */
  context?: "project" | "post";
  /** Replaces the small pencil/plus button (must be a single button). */
  trigger?: ReactNode;
  /** After a successful save (e.g. to refresh a server-rendered page). */
  onSaved?: () => void;
}) {
  const isEdit = !!project;
  const copy = FORM_COPY[context];
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const form = useForm<ProjectInput, unknown, ProjectOutput>({
    resolver: zodResolver(projectInputSchema),
    defaultValues: toFormValues(project),
  });

  const onOpenChange = (next: boolean) => {
    if (next) form.reset(toFormValues(project)); // fresh values each time
    setOpen(next);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const result = isEdit
      ? await updateProject({ id: project.id, ...values })
      : await addProject(values);

    const error = applyActionResult(form, result);
    if (error) return void toast.error(error);

    toast.success(`${values.title} ${isEdit ? "updated" : "added"}.`);
    showConfetti();
    setOpen(false);
    // Already-loaded feed and grid batches refetch with the change
    void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    onSaved?.();
  });

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title={isEdit ? "Edit project" : copy.addTitle}
        description={
          isEdit
            ? `Update the details for ${project.title}.`
            : copy.addDescription
        }
        trigger={
          trigger ?? (
            <button
              type="button"
              className="flex items-center justify-center"
              aria-label={
                isEdit ? `Edit ${project.title}` : copy.addTriggerLabel
              }
            >
              {isEdit ? (
                <EditIcon className="size-3 cursor-pointer transition-colors hover:text-primary" />
              ) : (
                <PlusIcon className="size-4 cursor-pointer" />
              )}
            </button>
          )
        }
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        submitDisabled={uploading}
        submitLabel={isEdit ? "Save changes" : copy.addSubmit}
        className="sm:max-w-2xl"
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder={copy.titlePlaceholder} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="project-description-editor">
                Description
              </FormLabel>
              <FormControl>
                <RichTextEditor
                  id="project-description-editor"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={copy.descriptionPlaceholder}
                  maxLength={PROJECT_DESCRIPTION_MAX_PLAIN}
                  minHeightClassName="min-h-36"
                  ariaLabel="Description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.imageLabel}</FormLabel>
              <ImageUploadField
                value={field.value}
                onChange={(url) => field.onChange(url ?? "")}
                folder="jcm/projects"
                onUploadingChange={setUploading}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="githubUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>GitHub URL</FormLabel>
                <FormControl>
                  <Input
                    placeholder="https://github.com/..."
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="liveUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Live URL</FormLabel>
                <FormControl>
                  <Input
                    placeholder="https://example.com"
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {PROJECT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="techStacks"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tech stack</FormLabel>
              <FormControl>
                <TagInput
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a technology (Enter or comma)"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="featured"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3 rounded-lg border border-border p-3">
              <FormControl>
                <input
                  type="checkbox"
                  checked={Boolean(field.value)}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-input accent-primary"
                />
              </FormControl>
              <div className="space-y-0.5 leading-snug">
                <FormLabel className="cursor-pointer">
                  Feature on profile
                </FormLabel>
                <p className="text-xs text-muted-foreground">
                  {copy.featuredDescription}
                </p>
              </div>
            </FormItem>
          )}
        />
      </EditorDialog>
    </Form>
  );
}
