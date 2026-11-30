"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { EditorDialog } from "@/components/forms/EditorDialog";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Form,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getActionError } from "@/lib/action-result";
import { applyActionResult } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { deleteMyFeedback, submitFeedback } from "../actions";
import {
  FEEDBACK_HEADLINE_MAX,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_STATUS_COPY,
} from "../constants";
import type { OwnFeedback } from "../queries";
import { submitFeedbackSchema, type SubmitFeedbackInput } from "../schemas";
import { StarRatingInput } from "./StarRating";

export default function FeedbackDialog({
  open,
  onOpenChange,
  existing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: OwnFeedback | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<SubmitFeedbackInput>({
    resolver: zodResolver(submitFeedbackSchema),
    defaultValues: { rating: 0, message: "", headline: "" },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        rating: existing?.rating ?? 0,
        message: existing?.message ?? "",
        headline: existing?.headline ?? "",
      });
    }
  }, [open, existing, form]);

  const message = useWatch({ control: form.control, name: "message" }) ?? "";

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["feedback", "mine"] });
    router.refresh(); // the public list may have changed
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const error = applyActionResult(form, await submitFeedback(values));
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(
      existing
        ? "Feedback updated, pending review."
        : "Thanks! Your feedback was sent for review.",
    );
    onOpenChange(false);
    await refresh();
  });

  const onDelete = async () => {
    setIsDeleting(true);
    const error = getActionError(await deleteMyFeedback());
    setIsDeleting(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Your feedback was deleted.");
    onOpenChange(false);
    await refresh();
  };

  const status = existing ? FEEDBACK_STATUS_COPY[existing.status] : null;

  return (
    <Form {...form}>
      <EditorDialog
        open={open}
        onOpenChange={onOpenChange}
        title={existing ? "Edit your feedback" : "Leave feedback"}
        description="Share what you think of John's work. Once John approves it, it appears on his profile with your name and photo."
        onSubmit={onSubmit}
        isSubmitting={form.formState.isSubmitting}
        submitLabel={existing ? "Resubmit" : "Send feedback"}
        footerStart={
          existing && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={onDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          )
        }
      >
        {status && existing && (
          <div
            role="status"
            className={cn(
              "rounded-lg border px-3 py-2 text-sm",
              existing.status === "approved" &&
                "border-primary/40 bg-primary-soft",
            )}
          >
            <p className="font-semibold">{status.label}</p>
            <p className="text-muted-foreground">{status.description}</p>
            {existing.status === "approved" && (
              <p className="mt-1 text-muted-foreground">
                Editing it sends it back for review.
              </p>
            )}
          </div>
        )}

        <FormField
          control={form.control}
          name="rating"
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Your rating</FormLabel>
              <FormControl>
                <StarRatingInput
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!fieldState.error}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="headline"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Your role (optional)</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Recruiter at Acme"
                  maxLength={FEEDBACK_HEADLINE_MAX}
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
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Feedback</FormLabel>
              <FormControl>
                <Textarea
                  rows={5}
                  maxLength={FEEDBACK_MESSAGE_MAX}
                  placeholder="What stood out to you?"
                  {...field}
                />
              </FormControl>
              <div className="flex items-start justify-between gap-2">
                <FormMessage />
                <FormDescription className="ml-auto shrink-0 tabular-nums">
                  {message.length}/{FEEDBACK_MESSAGE_MAX}
                </FormDescription>
              </div>
            </FormItem>
          )}
        />
      </EditorDialog>
    </Form>
  );
}
