"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { EditIconButton } from "@/components/forms/EditIconButton";
import { EditorDialog } from "@/components/forms/EditorDialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { applyActionResult } from "@/lib/form-errors";
import { showConfetti } from "@/lib/confetti";
import { updateAboutMessage } from "../../actions";
import { normalizeAboutHtml } from "../../lib/sanitize-about";
import { aboutSchema } from "../../schemas";
import { AboutRichTextEditor } from "./AboutRichTextEditor";

type AboutInput = z.input<typeof aboutSchema>;

/** Pencil trigger + rich-text dialog for editing the About section (owner only). */
const EditAboutMessageDialog = ({ currentAbout }: { currentAbout: string }) => {
  const [open, setOpen] = useState(false);
  const form = useForm<AboutInput>({
    resolver: zodResolver(aboutSchema),
    defaultValues: { about: normalizeAboutHtml(currentAbout) },
  });

  const onOpenChange = (next: boolean) => {
    if (next) form.reset({ about: normalizeAboutHtml(currentAbout) });
    setOpen(next);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const error = applyActionResult(form, await updateAboutMessage(values));
    if (error) return void toast.error(error);
    toast.success("About section updated.");
    showConfetti();
    setOpen(false);
  });

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Edit about"
        description="Your professional summary, shown in the About section."
        trigger={<EditIconButton label="Edit about" />}
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        className="sm:max-w-2xl"
      >
        <FormField
          control={form.control}
          name="about"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="about-rich-editor">About</FormLabel>
              <FormControl>
                <AboutRichTextEditor
                  id="about-rich-editor"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </EditorDialog>
    </Form>
  );
};

export default EditAboutMessageDialog;
