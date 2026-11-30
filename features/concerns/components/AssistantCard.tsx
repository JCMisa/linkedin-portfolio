import Link from "next/link";
import { BotIcon, MicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatCallLimit,
  VOICE_CALL_MAX_SECONDS,
  VOICE_CALLS_PER_ACCOUNT,
} from "@/features/contact/constants";

const STEPS = [
  { title: "Sign in", text: "So John knows who to get back to." },
  {
    title: "Allow your microphone",
    text: "Your browser asks once. Audio is only used during the call.",
  },
  {
    title: "Talk naturally",
    text: "JCM asks why you're reaching out, your email and, if you like, your phone.",
  },
  {
    title: "Review and send",
    text: "Check the summary, edit anything, then send it to John.",
  },
];

// Bar heights (%) and delays (s) for the "speaking" preview
const BARS = [40, 70, 100, 60, 85, 45, 75, 55, 90, 50, 65, 35];

/** "Talk to JCM Assistant": a preview of the call screen and how it works. */
export function AssistantCard() {
  return (
    <section
      aria-labelledby="assistant-heading"
      className="overflow-hidden rounded-lg border bg-card"
    >
      {/* Call preview (decorative) */}
      <div
        aria-hidden
        className="flex flex-col items-center gap-4 border-b bg-muted/50 px-5 pt-6 pb-5"
      >
        <div className="relative flex size-16 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-primary/20 motion-safe:animate-ping" />
          <span className="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <BotIcon className="size-7" />
          </span>
        </div>
        <div className="flex h-8 items-center gap-1">
          {BARS.map((height, i) => (
            <span
              key={i}
              className="voice-bar w-1 rounded-full bg-primary"
              style={{ height: `${height}%`, animationDelay: `${i * 0.09}s` }}
            />
          ))}
        </div>
        <div className="flex w-full flex-col gap-2 text-sm">
          <p className="max-w-[85%] self-start rounded-lg rounded-tl-sm bg-card px-3 py-2 shadow-sm">
            Hi! I&apos;m JCM. What would you like to build?
          </p>
          <p className="max-w-[85%] self-end rounded-lg rounded-tr-sm bg-primary px-3 py-2 text-primary-foreground shadow-sm">
            A booking site for my clinic, ideally by March.
          </p>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div>
          <h2 id="assistant-heading" className="text-base font-semibold">
            Prefer to talk?
          </h2>
          <p className="text-sm text-muted-foreground">
            The JCM voice assistant turns a short call into a clear brief for
            John.
          </p>
        </div>

        <ol className="space-y-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{step.title}</p>
                <p className="text-xs text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <Button asChild className="w-full">
          <Link href="/contact/assistant">
            <MicIcon />
            Talk to JCM Assistant
          </Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {VOICE_CALLS_PER_ACCOUNT} calls per account, up to{" "}
          {formatCallLimit(VOICE_CALL_MAX_SECONDS)} each. Need more? Send John a
          message.
        </p>
      </div>
    </section>
  );
}
