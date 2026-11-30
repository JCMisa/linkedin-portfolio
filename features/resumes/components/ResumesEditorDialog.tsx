"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  FileUpIcon,
  LinkIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { EditorDialog } from "@/components/forms/EditorDialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { applyActionResult } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { saveResumes } from "../actions";
import {
  RESUME_TITLE_MAX,
  RESUMES_MAX,
  type PublicResume,
  type ResumeSource,
} from "../constants";
import { saveResumesSchema, type SaveResumesInput } from "../schemas";
import { PdfUploadField } from "./PdfUploadField";

const toForm = (resumes: PublicResume[]): SaveResumesInput => ({
  resumes: resumes.map(({ id, title, source, url, isDefault }) => ({
    id,
    title,
    source,
    url,
    isDefault,
  })),
});

const SOURCES: { value: ResumeSource; label: string; icon: typeof LinkIcon }[] =
  [
    { value: "upload", label: "Upload PDF", icon: FileUpIcon },
    { value: "link", label: "Link", icon: LinkIcon },
  ];

export default function ResumesEditorDialog({
  open,
  onOpenChange,
  resumes,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resumes: PublicResume[];
}) {
  const router = useRouter();
  const [uploads, setUploads] = useState(0);
  const form = useForm<SaveResumesInput>({
    resolver: zodResolver(saveResumesSchema),
    defaultValues: toForm(resumes),
  });
  const list = useFieldArray({
    control: form.control,
    name: "resumes",
    keyName: "key", // keep our own `id` field intact
  });
  const watched = useWatch({ control: form.control, name: "resumes" });
  // Remembers each entry's PDF and link while switching sources, so toggling
  // Upload PDF ⇄ Link never loses what was there
  const drafts = useRef(new Map<string, string>());

  const switchSource = (index: number, key: string, next: ResumeSource) => {
    const current = form.getValues(`resumes.${index}`);
    if (current.source === next) return;
    drafts.current.set(`${key}:${current.source}`, current.url);
    form.setValue(`resumes.${index}.source`, next, { shouldDirty: true });
    form.setValue(
      `resumes.${index}.url`,
      drafts.current.get(`${key}:${next}`) ?? "",
      { shouldDirty: true },
    );
  };

  useEffect(() => {
    if (open) {
      drafts.current.clear();
      form.reset(toForm(resumes));
    }
  }, [open, resumes, form]);

  const setDefault = (index: number) => {
    (watched ?? []).forEach((_, i) =>
      form.setValue(`resumes.${i}.isDefault`, i === index, {
        shouldDirty: true,
      }),
    );
  };

  const onSubmit = form.handleSubmit(async (values) => {
    // No default picked: the first resume becomes the default
    if (values.resumes.length && !values.resumes.some((r) => r.isDefault)) {
      values.resumes[0].isDefault = true;
    }
    const error = applyActionResult(form, await saveResumes(values));
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Resumes updated.");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Manage resumes"
        description="Upload a PDF or paste a link for each resume. The default one is linked from the home page."
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        submitDisabled={uploads > 0}
        className="sm:max-w-2xl"
        footerStart={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={list.fields.length >= RESUMES_MAX}
            onClick={() =>
              list.append({
                title: "",
                source: "upload",
                url: "",
                isDefault: list.fields.length === 0,
              })
            }
          >
            <PlusIcon /> Add resume
          </Button>
        }
      >
        {list.fields.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No resumes yet. Use “Add resume” below.
          </p>
        )}

        {list.fields.map((item, index) => {
          const current = watched?.[index];
          const isDefault = !!current?.isDefault;
          const source = current?.source ?? "upload";
          const label = current?.title?.trim() || "New resume";
          return (
            <fieldset
              key={item.key}
              className={cn(
                "flex flex-col gap-3 rounded-lg border p-4",
                isDefault && "border-primary/50",
              )}
            >
              <div className="flex items-center gap-2">
                <legend className="min-w-0 flex-1 truncate text-base font-semibold">
                  {label}
                </legend>
                {isDefault ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                    <StarIcon className="size-3 fill-current" /> Default
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDefault(index)}
                  >
                    <StarIcon /> Set as default
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    list.remove(index);
                    // Keep a default when the default one is removed
                    if (isDefault) {
                      setTimeout(() => {
                        if ((form.getValues("resumes") ?? []).length) {
                          form.setValue("resumes.0.isDefault", true);
                        }
                      });
                    }
                  }}
                  aria-label={`Remove ${label}`}
                >
                  <Trash2Icon />
                </Button>
              </div>

              <FormField
                control={form.control}
                name={`resumes.${index}.title`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Welding resume"
                        maxLength={RESUME_TITLE_MAX}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div
                role="radiogroup"
                aria-label="Resume source"
                className="inline-flex w-fit rounded-full border p-0.5"
              >
                {SOURCES.map(({ value, label: sourceLabel, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={source === value}
                    onClick={() => switchSource(index, item.key, value)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition-colors",
                      source === value
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent",
                    )}
                  >
                    <Icon className="size-4" />
                    {sourceLabel}
                  </button>
                ))}
              </div>

              <FormField
                control={form.control}
                name={`resumes.${index}.url`}
                render={({ field, fieldState }) => (
                  <FormItem>
                    {source === "upload" ? (
                      <PdfUploadField
                        value={field.value}
                        onChange={field.onChange}
                        invalid={!!fieldState.error}
                        onUploadingChange={(busy) =>
                          setUploads((n) => n + (busy ? 1 : -1))
                        }
                      />
                    ) : (
                      <>
                        <FormLabel>Link</FormLabel>
                        <FormControl>
                          <Input
                            type="url"
                            inputMode="url"
                            placeholder="https://drive.google.com/file/d/…"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Google Drive and Cloudinary links also get a Download
                          button; other links just open.
                        </FormDescription>
                      </>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>
          );
        })}

        {list.fields.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Removing a resume also removes its view and download stats.
          </p>
        )}
      </EditorDialog>
    </Form>
  );
}
