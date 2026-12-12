import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";
import Footer from "@/components/layout/Footer";
import { CHAT_DAILY_USER_LIMIT } from "@/features/chatbot/constants";
import {
  formatCallLimit,
  VOICE_CALL_MAX_SECONDS,
  VOICE_CALLS_PER_ACCOUNT,
} from "@/features/contact/constants";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description:
    "What this portfolio stores when you sign in, comment, send a message or call the voice assistant, who can see it, and how to delete it.",
  path: "/privacy",
});

/** Bump when the content changes (no Date in render: the page is static). */
const LAST_UPDATED = "December 12, 2026";

const SUMMARY: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: EyeIcon,
    title: "Public",
    text: "Your reactions, comments (with your optional headline) and approved feedback, with your name and photo.",
  },
  {
    icon: EyeOffIcon,
    title: "Private",
    text: "Messages, voice calls, chatbot questions and your email: only you and John see them.",
  },
  {
    icon: Trash2Icon,
    title: "Yours to delete",
    text: "Remove any message, call, chatbot question, comment or feedback, or your whole account.",
  },
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-2 border-t pt-6">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main id="main-content" className="px-4 pt-19.25 pb-16">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <article className="space-y-6 rounded-lg bg-card p-5 sm:p-8">
          <header className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <ShieldCheckIcon className="size-4" aria-hidden />
              Privacy
            </p>
            <h1 className="text-2xl font-semibold sm:text-3xl">
              What this portfolio keeps about you
            </h1>
            <p className="text-sm text-muted-foreground">
              Plain-language notes, last updated {LAST_UPDATED}. Browsing
              without an account stores nothing about you.
            </p>
          </header>

          <ul className="grid gap-3 sm:grid-cols-3">
            {SUMMARY.map(({ icon: Icon, title, text }) => (
              <li key={title} className="space-y-2 rounded-lg border p-4">
                <span className="flex size-9 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <Icon className="size-4" aria-hidden />
                </span>
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>

          <Section id="account" title="Your account">
            <p>
              Sign-in is handled by <strong>Clerk</strong>. When you create an
              account, this site saves your <strong>name</strong>,{" "}
              <strong>email address</strong> and <strong>profile photo</strong>{" "}
              from it. Your email is never shown to other visitors.
            </p>
          </Section>

          <Section id="public" title="What other visitors can see">
            <p>
              <strong>Reactions and comments</strong> on projects show your name
              and photo, including which reaction you picked. If you set a{" "}
              <strong>headline</strong> from your account menu, it appears under
              your name on comments and in the <strong>@mentions</strong> picker
              for that project. <strong>Feedback</strong> appears on the
              profile, with your name, photo and optional headline, only after
              John approves it.
            </p>
            <p>
              John can <strong>hide a comment</strong> on his projects. It stays
              saved, and only you and John can still read it; others see that a
              comment was hidden. You can still edit or delete it.
            </p>
          </Section>

          <Section id="private" title="What only you and John can see">
            <p>
              <strong>Contact messages</strong> are saved with the name, email,
              topic and text you send. John also gets a copy by email, sent
              through <strong>Resend</strong>.
            </p>
            <p>
              <strong>Voice calls</strong> are handled live by{" "}
              <strong>Vapi</strong> (with its speech and AI providers) and last
              at most {formatCallLimit(VOICE_CALL_MAX_SECONDS)} (
              {VOICE_CALLS_PER_ACCOUNT} calls per account). No audio recording
              is kept. The transcript is summarized by{" "}
              <strong>Google Gemini</strong>, and the summary and transcript are
              saved so John can follow up. Vapi keeps its own call logs under
              its privacy policy.
            </p>
            <p>
              Questions you ask the <strong>AI chatbot</strong> are answered by{" "}
              <strong>Google Gemini</strong>. This site saves your{" "}
              <strong>question</strong>, its <strong>outcome</strong> (answered,
              refused, rate limited or error) and the time you asked it, linked
              to your account so John can improve the portfolio and you can
              review or delete your history. A daily counter per account (
              {CHAT_DAILY_USER_LIMIT} questions a day, plus a site-wide daily
              cap) is kept briefly in Upstash to stay within the free tier; on
              Gemini&apos;s free tier, Google may use prompts and replies to
              improve its products, so avoid sharing sensitive personal details.
            </p>
          </Section>

          <Section id="notifications" title="Notifications and activity">
            <p>
              When you&apos;re signed in, the <strong>bell</strong> shows you
              John&apos;s replies and reactions to your comments, as well as{" "}
              <strong>@mentions</strong> from other members. The site saves
              which individual notifications you mark read and when you last
              used <strong>Mark all read</strong>. No notification emails are
              sent to you.
            </p>
            <p>
              John sees <strong>activity</strong> on his portfolio with your
              name and photo: joining, reactions, comments, replies, shares,
              messages, voice calls and feedback. A share made while signed out
              has no name. Anything you delete leaves these lists too.
            </p>
          </Section>

          <Section id="counts" title="Resume views and downloads">
            <p>
              Opening or downloading a resume is counted. If you&apos;re signed
              in, the count is linked to your account so John can see who was
              interested. To avoid counting the same visitor twice, the rate
              limiter keeps a one-way hash of your IP address for a couple of
              hours at most. It is never stored with your data.
            </p>
          </Section>

          <Section id="shares" title="Sharing a project">
            <p>
              Using a project&apos;s <strong>Share</strong> menu is counted,
              with the option you picked (such as copy link or WhatsApp). If
              you&apos;re signed in, the share is linked to your account and
              your name may appear on that post. To limit repeated counting, the
              rate limiter briefly keeps a one-way hash of your IP address. The
              other site only receives the project&apos;s link and title.
            </p>
          </Section>

          <Section
            id="attachments"
            title="Pictures, GIFs and emoji in comments"
          >
            <p>
              A <strong>picture</strong> you attach to a comment is stored in
              Cloudinary and shown with the comment. It&apos;s deleted when you
              remove it from the comment or delete the comment.
            </p>
            <p>
              <strong>GIFs</strong> come from GIPHY. Your searches go through
              this site, so GIPHY receives only the search words, never who you
              are. The GIF you pick is shown from GIPHY&apos;s servers.
            </p>
            <p>
              The <strong>emoji picker</strong> downloads its emoji list from
              jsDelivr (a public file host) the first time you open it, and
              remembers your recently used emoji in your browser only.
            </p>
          </Section>

          <Section id="translation" title="Translation">
            <p>
              The <strong>language</strong> button and{" "}
              <strong>See translation</strong> use the translator built into
              your browser, which works on your device. This site sends no text
              to a translation service. Your browser may download a language
              model from its maker the first time, and the language you pick is
              remembered in your browser only.
            </p>
          </Section>

          <Section id="services" title="Services this site uses">
            <p>
              Vercel (hosting), Neon (database, Singapore), Upstash (rate
              limits, Singapore), Clerk (accounts), Cloudinary (images and
              resumes), Vapi (voice calls), Google Gemini (AI), Resend (email to
              John), GIPHY (GIFs) and jsDelivr (emoji list). There are no ads
              and no analytics trackers.
            </p>
          </Section>

          <Section id="delete" title="Deleting your data">
            <p>
              On the{" "}
              <Link href="/contact" className="text-primary hover:underline">
                contact page
              </Link>{" "}
              you can delete any message or voice call you sent. On the{" "}
              <Link
                href="/contact/assistant"
                className="text-primary hover:underline"
              >
                assistant page
              </Link>{" "}
              you can delete individual saved chatbot questions or clear your
              entire chatbot history. You can delete your comments on each
              project and your feedback from the profile.
            </p>
            <p>
              To delete <strong>everything</strong>, open your account menu
              (your photo in the top bar), choose{" "}
              <strong>Manage account</strong>, open <strong>Security</strong>,
              then <strong>Delete account</strong>. Your headline, reactions,
              comments, mentions, notification read markers, shares, feedback,
              messages, voice calls and chatbot questions are removed with it.
              Resume view counts stay, without your name.
            </p>
          </Section>

          <Section id="questions" title="Questions">
            <p>
              Ask John anything about your data through the{" "}
              <Link href="/contact" className="text-primary hover:underline">
                contact page
              </Link>
              .
            </p>
          </Section>
        </article>

        <Footer />
      </div>
    </main>
  );
}
