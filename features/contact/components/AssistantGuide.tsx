import {
  ClockIcon,
  FileCheckIcon,
  MailIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  ShieldCheckIcon,
  VolumeXIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { formatCallLimit, VOICE_CALL_MAX_SECONDS } from "../constants";

const ASKS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: MessageSquareTextIcon,
    title: "Why you're reaching out",
    text: "A project, a job offer or a question.",
  },
  {
    icon: MailIcon,
    title: "Your email",
    text: "JCM reads it back so it's spelled right.",
  },
  {
    icon: PhoneIcon,
    title: "Your phone number",
    text: "Optional. Say you'd rather not, and that's fine.",
  },
];

const TIPS: { icon: LucideIcon; text: string }[] = [
  { icon: VolumeXIcon, text: "Find a quiet spot and speak normally." },
  {
    icon: ClockIcon,
    text: `The call ends on its own after ${formatCallLimit(VOICE_CALL_MAX_SECONDS)}.`,
  },
  {
    icon: FileCheckIcon,
    text: "You'll check and edit the summary before it's sent.",
  },
];

/** Side panel on /contact/assistant: what to expect before calling. */
export function AssistantGuide() {
  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby="asks-heading"
        className="rounded-lg border bg-card p-4 sm:p-5"
      >
        <h2 id="asks-heading" className="text-base font-semibold">
          What JCM will ask
        </h2>
        <p className="text-sm text-muted-foreground">
          Your name comes from your account.
        </p>
        <ol className="mt-4 space-y-3">
          {ASKS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-3">
              <span className="relative flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <Icon className="size-4" aria-hidden />
                <span className="absolute -top-1.5 -left-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                  {i + 1}
                </span>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="tips-heading"
        className="rounded-lg border bg-card p-4 sm:p-5"
      >
        <h2 id="tips-heading" className="text-base font-semibold">
          For a quick call
        </h2>
        <ul className="mt-3 space-y-2.5">
          {TIPS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2.5 text-sm">
              <Icon
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="privacy-heading"
        className="flex gap-3 rounded-lg border bg-card p-4 sm:p-5"
      >
        <ShieldCheckIcon
          className="mt-0.5 size-5 shrink-0 text-success"
          aria-hidden
        />
        <div>
          <h2 id="privacy-heading" className="text-sm font-semibold">
            What happens to your call
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            The voice is handled by our call provider (Vapi) while you talk. The
            transcript and summary are saved so John can follow up. Only you and
            John can see them, and you can delete them on the{" "}
            <Link href="/contact" className="text-primary hover:underline">
              contact page
            </Link>
            .{" "}
            <Link href="/privacy" className="text-primary hover:underline">
              Privacy
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
