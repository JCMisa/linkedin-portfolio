import { ClockIcon, GlobeIcon, MapPinIcon } from "lucide-react";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import type { PersonalInfoType } from "@/db/schema";

/** Page header: who you're contacting and what to expect. */
export function ContactHero({ info }: { info: PersonalInfoType }) {
  const facts = [
    { icon: ClockIcon, label: "Replies within 24 hours" },
    { icon: GlobeIcon, label: "Remote, worldwide · UTC+8" },
    { icon: MapPinIcon, label: `${info.city}, ${info.country}` },
  ];

  return (
    <section className="flex flex-col gap-5 overflow-hidden rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
      <PersonAvatar
        name={info.name}
        src={info.profileImg}
        className="size-16 border-2 border-card ring-2 ring-primary/30 sm:size-20"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
          <span className="size-1.5 rounded-full bg-success" aria-hidden />
          Open to new projects
        </span>
        <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
          Let&apos;s work together
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Tell {info.name.split(" ")[0]} about your project, role or idea. Send
          a message below or talk it through with the JCM voice assistant.
        </p>
      </div>
      <ul className="flex flex-wrap gap-2 sm:max-w-xs sm:flex-col sm:items-end">
        {facts.map(({ icon: Icon, label }) => (
          <li
            key={label}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground"
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
