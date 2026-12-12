"use client";

import { useEffect, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, WrenchIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkillsEditorDialog } from "@/features/profile/components/dialogs/admin-dialogs";
import { useCurrentUser } from "@/features/users/hooks";
import { scrollToElementById } from "@/lib/scroll-to-hash";

type SkillCategory = {
  id: string;
  title: string;
  description: string;
  items: string[];
  createdAt: Date | string;
  updatedAt: Date | string;
};

interface SkillsContentProps {
  skills: SkillCategory[];
}

const PREVIEW_CATEGORY_COUNT = 3;

const SkillsContent = ({ skills }: SkillsContentProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { isAdmin: isOwner } = useCurrentUser();

  useEffect(() => {
    let settleTimer: number | undefined;

    const scrollToSkills = () => {
      if (window.location.hash !== "#skills") return;
      requestAnimationFrame(() => {
        scrollToElementById("skills");
      });
      // Re-align once if a Suspense card above streamed in shortly after navigation
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        const el = document.getElementById("skills");
        if (!el) return;
        const top = el.getBoundingClientRect().top;
        if (Math.abs(top - 72) > 12) {
          scrollToElementById("skills");
        }
      }, 260);
    };

    scrollToSkills();
    window.addEventListener("hashchange", scrollToSkills);
    return () => {
      window.clearTimeout(settleTimer);
      window.removeEventListener("hashchange", scrollToSkills);
    };
  }, []);

  const hasMore = skills.length > PREVIEW_CATEGORY_COUNT;
  const visibleSkills = isExpanded
    ? skills
    : skills.slice(0, PREVIEW_CATEGORY_COUNT);

  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="w-full scroll-mt-18 overflow-hidden rounded-lg bg-card"
    >
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 id="skills-heading" className="text-xl font-semibold">
            Skills
          </h2>
          {isOwner && <SkillsEditorDialog currentSkills={skills} />}
        </div>

        {visibleSkills.length > 0 ? (
          <div className="mt-2 divide-y divide-border">
            {visibleSkills.map((skill) => (
              <div key={skill.id} className="py-3.5 first:pt-2 last:pb-0">
                <h3 className="text-sm font-semibold text-foreground">
                  {skill.title}
                </h3>
                {skill.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {skill.description}
                  </p>
                )}
                {skill.items.length > 0 && (
                  <ul
                    translate="no"
                    className="mt-2 flex flex-wrap gap-1.5"
                    aria-label={skill.title}
                  >
                    {skill.items.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="rounded-md bg-secondary/70 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState
              size="compact"
              icon={WrenchIcon}
              title="No skills listed yet"
            />
          </div>
        )}
      </div>

      {hasMore && (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-t border-border px-4 py-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <span>
            {isExpanded ? "Show less" : `Show all ${skills.length} skills`}
          </span>
          {isExpanded ? (
            <ArrowUpIcon className="size-4" aria-hidden />
          ) : (
            <ArrowDownIcon className="size-4" aria-hidden />
          )}
        </button>
      )}
    </section>
  );
};

export default SkillsContent;
