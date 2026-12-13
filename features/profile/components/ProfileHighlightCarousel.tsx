"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { plural } from "@/lib/utils";

interface ProfileHighlightCarouselProps {
  city?: string | null;
  province?: string | null;
  projectsCount: number;
  certificatesCount: number;
  defaultResumeSlug?: string | null;
}

interface HighlightCard {
  key: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

/**
 * LinkedIn-style horizontal scrollable highlight cards at the bottom of the
 * profile header (`Open to work`, JCM AI voice assistant, resumes, and shipped work).
 */
export function ProfileHighlightCarousel({
  city,
  province,
  projectsCount,
  certificatesCount,
  defaultResumeSlug,
}: ProfileHighlightCarouselProps) {
  const location = [city, province].filter(Boolean).join(", ") || "Laguna";

  const cards: HighlightCard[] = [
    {
      key: "open-to-work",
      title: "Open to work · Fullstack & AI Developer",
      subtitle: `${location} · Remote & Hybrid roles`,
      cta: "Send a message",
      href: "/contact",
    },
    {
      key: "voice-ai",
      title: "Talk to JCM AI Voice Assistant",
      subtitle: "Ask about skills, experience, or leave a voice inquiry",
      cta: "Try assistant",
      href: "/contact/assistant",
    },
    {
      key: "resumes",
      title: "IT & VA Resumes ready",
      subtitle: "Preview interactive PDFs or download latest copies",
      cta: "View resume",
      href: defaultResumeSlug ? `/resume/${defaultResumeSlug}` : "/profile",
    },
    {
      key: "work",
      title: `${plural(projectsCount, "project")} · ${plural(certificatesCount, "certificate")}`,
      subtitle: "Next.js, TypeScript, Neon Postgres, AI & cloud builds",
      cta: "Browse projects",
      href: "/projects",
    },
  ];

  return (
    <Carousel
      edgeFade
      opts={{ align: "start", dragFree: true }}
      aria-label="Profile highlights, drag sideways for more"
      className="mt-4 w-full"
    >
      <CarouselContent className="no-scrollbar -ml-3 cursor-grab select-none active:cursor-grabbing">
        {cards.map((card) => (
          <CarouselItem
            key={card.key}
            className="basis-[84%] pl-3 sm:basis-[56%] md:basis-[48%]"
          >
            <Link
              href={card.href}
              className="flex h-full flex-col justify-between gap-1.5 rounded-lg border border-border bg-secondary/45 p-3.5 transition-colors hover:bg-accent/60"
            >
              <div className="space-y-0.5">
                <p className="truncate text-sm font-semibold text-foreground">
                  {card.title}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {card.subtitle}
                </p>
              </div>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                {card.cta}
                <ArrowRightIcon className="size-3.5" aria-hidden />
              </span>
            </Link>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="top-1/2 left-2 z-10 size-8 -translate-y-1/2 border-border bg-card text-foreground shadow-md hover:bg-accent disabled:hidden" />
      <CarouselNext className="top-1/2 right-2 z-10 size-8 -translate-y-1/2 border-border bg-card text-foreground shadow-md hover:bg-accent disabled:hidden" />
    </Carousel>
  );
}
