"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { LoaderCircleIcon, LogInIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { applyActionResult } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { submitConcern } from "../actions";
import {
  CONCERN_MESSAGE_MAX,
  CONCERN_SUBJECT_MAX,
  CONCERN_TOPICS,
} from "../constants";
import { submitConcernSchema, type SubmitConcernInput } from "../schemas";
import { signInHref } from "@/lib/sign-in-href";

const EMPTY: SubmitConcernInput = {
  name: "",
  email: "",
  topic: "project",
  subject: "",
  message: "",
};

/**
 * Contact form. Signed-in visitors only, so every message has a real sender,
 * a reply address and a status they can follow under "Your messages".
 */
export function ConcernForm() {
  const { isLoaded, isSignedIn, user } = useUser();
  const queryClient = useQueryClient();
  const form = useForm<SubmitConcernInput>({
    resolver: zodResolver(submitConcernSchema),
    defaultValues: EMPTY,
  });

  // Prefill from the Clerk account once it loads (the visitor can change it)
  useEffect(() => {
    if (!user) return;
    form.reset({
      ...form.getValues(),
      name: form.getValues("name") || user.fullName || "",
      email:
        form.getValues("email") || user.primaryEmailAddress?.emailAddress || "",
    });
  }, [user, form]);

  const message = useWatch({ control: form.control, name: "message" }) ?? "";

  const onSubmit = form.handleSubmit(async (values) => {
    const error = applyActionResult(form, await submitConcern(values));
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(`Message sent. John will reply to ${values.email}.`);
    form.reset({ ...values, subject: "", message: "" });
    await queryClient.invalidateQueries({ queryKey: ["concerns", "mine"] });
  });

  return (
    <section
      aria-labelledby="contact-form-heading"
      className="space-y-5 rounded-lg bg-card p-5 sm:p-6"
    >
      <div className="space-y-1">
        <h2 id="contact-form-heading" className="text-xl font-semibold">
          Send a message
        </h2>
        <p className="text-sm text-muted-foreground">
          John usually replies within 24 hours. Only he sees your message, and
          you can delete it anytime.{" "}
          <Link href="/privacy" className="text-primary hover:underline">
            Privacy
          </Link>
        </p>
      </div>

      {!isLoaded || !isSignedIn ? (
        <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
          <p className="text-sm">
            Sign in to send a message. You&apos;ll be able to follow its status
            here, and John can reply to you directly.
          </p>
          <Button asChild className="w-full">
            <Link href={signInHref("/contact")}>
              <LogInIcon />
              Sign in to message John
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">
            Prefer email? Use the direct contact details on this page.
          </p>
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your name</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" maxLength={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Your email
                      <span className="font-normal text-muted-foreground">
                        (for replies)
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="topic"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>What is it about?</FormLabel>
                  <div
                    role="radiogroup"
                    aria-label="Topic"
                    className="flex flex-wrap gap-2"
                  >
                    {CONCERN_TOPICS.map((topic) => {
                      const checked = field.value === topic.value;
                      return (
                        <button
                          key={topic.value}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={() => field.onChange(topic.value)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-sm font-semibold transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-accent hover:text-foreground",
                          )}
                        >
                          {topic.label}
                        </button>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subject</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Landing page for my startup"
                      maxLength={CONCERN_SUBJECT_MAX}
                      {...field}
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
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={6}
                      maxLength={CONCERN_MESSAGE_MAX}
                      placeholder="Share the details: goals, timeline, budget or questions."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <div className="flex items-start justify-between gap-2">
                    <FormMessage />
                    <FormDescription className="ml-auto shrink-0 tabular-nums">
                      {message.length}/{CONCERN_MESSAGE_MAX}
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <SendIcon />
              )}
              {form.formState.isSubmitting ? "Sending…" : "Send message"}
            </Button>
          </form>
        </Form>
      )}
    </section>
  );
}
