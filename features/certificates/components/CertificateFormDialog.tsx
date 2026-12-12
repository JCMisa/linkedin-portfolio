"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { EditIcon, PlusIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { DatePicker } from "@/components/forms/DatePicker";
import { EditorDialog } from "@/components/forms/EditorDialog";
import { ImageUploadField } from "@/components/forms/ImageUploadField";
import { RichTextEditor } from "@/components/forms/RichTextEditor";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { applyActionResult } from "@/lib/form-errors";
import { showConfetti } from "@/lib/confetti";
import { normalizeRichTextHtml } from "@/lib/rich-text";
import { useQueryClient } from "@tanstack/react-query";
import { addCertificate, updateCertificate } from "../actions";
import { CERTIFICATE_DESCRIPTION_MAX_PLAIN } from "../constants";
import { certificateKeys } from "../hooks";
import { certificateInputSchema, type CertificateInput } from "../schemas";

type CertificateOutput = z.output<typeof certificateInputSchema>;

const toFormValues = (cert?: CertificateType): CertificateInput => ({
  title: cert?.title ?? "",
  description: normalizeRichTextHtml(cert?.description ?? ""),
  imageUrl: cert?.image ?? "",
  // Cached reads can return dates as ISO strings; normalize to Date
  acquiredDate: cert?.acquiredDate ? new Date(cert.acquiredDate) : new Date(),
});

/** Create a certificate (no `certificate` prop) or edit an existing one. */
export default function CertificateFormDialog({
  certificate,
  trigger,
}: {
  certificate?: CertificateType;
  trigger?: ReactNode;
}) {
  const isEdit = !!certificate;
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const form = useForm<CertificateInput, unknown, CertificateOutput>({
    resolver: zodResolver(certificateInputSchema),
    defaultValues: toFormValues(certificate),
  });

  const onOpenChange = (next: boolean) => {
    if (next) form.reset(toFormValues(certificate));
    setOpen(next);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const result = isEdit
      ? await updateCertificate({ id: certificate.id, ...values })
      : await addCertificate(values);

    const error = applyActionResult(form, result);
    if (error) return void toast.error(error);

    toast.success(`${values.title} ${isEdit ? "updated" : "added"}.`);
    showConfetti();
    setOpen(false);
    // Batches loaded while scrolling refetch with the change
    void queryClient.invalidateQueries({ queryKey: certificateKeys.all });
  });

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title={isEdit ? "Edit certificate" : "Add new certificate"}
        description={
          isEdit
            ? `Update the details for ${certificate.title}.`
            : "Fill in the details of your new certificate."
        }
        trigger={
          trigger ?? (
            <button
              type="button"
              className="flex items-center justify-center"
              aria-label={
                isEdit ? `Edit ${certificate.title}` : "Add certificate"
              }
            >
              {isEdit ? (
                <EditIcon className="size-3 cursor-pointer hover:text-primary" />
              ) : (
                <PlusIcon className="size-4 cursor-pointer" />
              )}
            </button>
          )
        }
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        submitDisabled={uploading}
        submitLabel={isEdit ? "Save changes" : "Add certificate"}
        className="sm:max-w-2xl"
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="Certificate title" {...field} />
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
              <FormLabel htmlFor="certificate-description-editor">
                Description
              </FormLabel>
              <FormControl>
                <RichTextEditor
                  id="certificate-description-editor"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="What is it for?"
                  maxLength={CERTIFICATE_DESCRIPTION_MAX_PLAIN}
                  minHeightClassName="min-h-32"
                  ariaLabel="Description"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="acquiredDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date acquired</FormLabel>
              <FormControl>
                <DatePicker
                  value={field.value as Date | undefined}
                  onChange={(date) => field.onChange(date ?? undefined)}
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
              <FormLabel>Certificate image</FormLabel>
              <ImageUploadField
                value={field.value}
                onChange={(url) => field.onChange(url ?? "")}
                folder="jcm"
                onUploadingChange={setUploading}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </EditorDialog>
    </Form>
  );
}
