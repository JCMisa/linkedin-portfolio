import Image from "next/image";
import Link from "next/link";
import {
  BotIcon,
  MessageSquareIcon,
  MicIcon,
  StarIcon,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { getLatestProjects } from "@/features/projects/queries";
import type { AuthVariant } from "../constants";

const COPY: Record<AuthVariant, { title: string; text: string }> = {
  "sign-in": {
    title: "Welcome back",
    text: "Sign in to pick up where you left off on John's portfolio.",
  },
  "sign-up": {
    title: "Join John's network",
    text: "A free account opens up the parts of this portfolio that talk back.",
  },
};

const PERKS: { icon: LucideIcon; label: string }[] = [
  { icon: MessageSquareIcon, label: "React to and comment on projects" },
  { icon: BotIcon, label: "Ask JCM AI about John" },
  { icon: MicIcon, label: "Talk to the voice assistant" },
  { icon: StarIcon, label: "Leave feedback on the portfolio" },
];

/** The desktop side panel of the auth pages. Cached reads only: no session. */
export function AuthShowcase({ variant }: { variant: AuthVariant }) {
  const { title, text } = COPY[variant];

  return (
    <div className="space-y-6 rounded-lg bg-primary-soft p-8">
      <Logo className="size-12" />
      <div className="space-y-2">
        <h2 className="text-3xl font-semibold text-balance">{title}</h2>
        <p className="text-muted-foreground">{text}</p>
      </div>
      <ul className="space-y-3">
        {PERKS.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-3 text-sm">
            <Icon className="size-5 shrink-0 text-primary" />
            {label}
          </li>
        ))}
      </ul>
      <LatestProject />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-primary">
        <Link href="/" className="hover:underline">
          Back to the portfolio
        </Link>
        <Link href="/privacy" className="hover:underline">
          Privacy policy
        </Link>
      </div>
    </div>
  );
}

async function LatestProject() {
  const [project] = await getLatestProjects(1);
  if (!project) return null;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex items-center gap-3 rounded-lg border bg-card p-3 hover:bg-accent"
    >
      {project.image && (
        <Image
          src={project.image}
          alt=""
          width={96}
          height={64}
          className="h-16 w-24 shrink-0 rounded-sm object-cover"
        />
      )}
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">
          Latest project
        </span>
        <span className="line-clamp-2 text-sm font-semibold">
          {project.title}
        </span>
      </span>
    </Link>
  );
}
