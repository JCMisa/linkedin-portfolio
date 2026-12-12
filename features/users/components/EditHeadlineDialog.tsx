"use client";

import { useUser } from "@clerk/nextjs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { EditorDialog } from "@/components/forms/EditorDialog";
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
import { projectKeys } from "@/features/projects/hooks";
import { applyActionResult } from "@/lib/form-errors";
import { updateHeadline } from "../actions";
import { USER_HEADLINE_MAX } from "../constants";
import { userKeys } from "../hooks";
import { headlineSchema, type HeadlineInput } from "../schemas";

/**
 * Dialog for editing the signed-in member's public one-line headline shown
 * under their name in comments.
 */
export function EditHeadlineDialog({
  open,
  onOpenChange,
  currentHeadline,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentHeadline: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user: clerkUser } = useUser();

  const form = useForm<HeadlineInput>({
    resolver: zodResolver(headlineSchema),
    defaultValues: { headline: currentHeadline },
  });

  useEffect(() => {
    if (open) {
      form.reset({ headline: currentHeadline });
    }
  }, [open, currentHeadline, form]);

  const headline = useWatch({ control: form.control, name: "headline" }) ?? "";

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await updateHeadline(values);
    const error = applyActionResult(form, result);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(
      result?.data?.headline ? "Headline updated." : "Headline cleared.",
    );
    onOpenChange(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: userKeys.me(clerkUser?.id) }),
      queryClient.invalidateQueries({ queryKey: projectKeys.all }),
    ]);
    router.refresh();
  });

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Edit headline"
        description="Shown under your name in comments. Leave blank to show when you joined."
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        submitLabel="Save"
      >
        <FormField
          control={form.control}
          name="headline"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Headline</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Full-stack engineer at Acme"
                  maxLength={USER_HEADLINE_MAX}
                  {...field}
                />
              </FormControl>
              <div className="flex items-start justify-between gap-2">
                <FormMessage />
                <FormDescription className="ml-auto shrink-0 tabular-nums">
                  {headline.length}/{USER_HEADLINE_MAX}
                </FormDescription>
              </div>
            </FormItem>
          )}
        />
      </EditorDialog>
    </Form>
  );
}
