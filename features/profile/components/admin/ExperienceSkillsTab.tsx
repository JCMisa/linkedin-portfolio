"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusinessIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { Button } from "@/components/ui/button";
import type { ExperiencesType, PersonalInfoType } from "@/db/schema";
import { getActionError } from "@/lib/action-result";
import { showConfetti } from "@/lib/confetti";
import { formatMonthYear } from "@/lib/time";
import { updateExperiences } from "../../actions";
import {
  ExperiencesEditorDialog,
  ServicesEditorDialog,
  SingleExperienceEditorDialog,
  SkillsEditorDialog,
  TestimonialsEditorDialog,
} from "../dialogs/admin-dialogs";
import { AdminSectionCard } from "./AdminSectionCard";

function sortExperiences(list: ExperiencesType[]): ExperiencesType[] {
  const endMs = (e: ExperiencesType) =>
    e.dateTo ? new Date(e.dateTo).getTime() : Number.POSITIVE_INFINITY;
  const startMs = (e: ExperiencesType) => new Date(e.dateFrom || 0).getTime();
  return [...list].sort(
    (a, b) => endMs(b) - endMs(a) || startMs(b) - startMs(a),
  );
}

function formatDateRange(from: string, to: string): string {
  const start = from ? formatMonthYear(from) : "Start not set";
  const end = to ? formatMonthYear(to) : "Present";
  return `${start} – ${end}`;
}

function makeBlankExperience(): ExperiencesType {
  const now = new Date();
  return {
    id: crypto.randomUUID(),
    title: "",
    company: "",
    description: "",
    bannerImg: "",
    dateFrom: "",
    dateTo: "",
    skills: [],
    createdAt: now,
    updatedAt: now,
  };
}

function ExperiencesSection({
  experiences,
}: {
  experiences: ExperiencesType[];
}) {
  const router = useRouter();
  const sorted = useMemo(() => sortExperiences(experiences), [experiences]);
  const [editing, setEditing] = useState<{
    open: boolean;
    isNew: boolean;
    item: ExperiencesType | null;
  }>({ open: false, isNew: false, item: null });
  const [batchOpen, setBatchOpen] = useState(false);
  const [deleting, setDeleting] = useState<ExperiencesType | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const persist = async (next: ExperiencesType[], message: string) => {
    const error = getActionError(
      await updateExperiences({ experiences: next }),
    );
    if (error) throw new Error(error);
    toast.success(message);
    showConfetti();
    router.refresh();
  };

  const handleSaveSingle = async (saved: ExperiencesType) => {
    const next = editing.isNew
      ? [saved, ...experiences]
      : experiences.map((e) => (e.id === saved.id ? saved : e));
    await persist(
      next,
      editing.isNew ? "Experience added." : "Experience updated.",
    );
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeletePending(true);
    try {
      const next = experiences.filter((e) => e.id !== deleting.id);
      await persist(next, "Experience deleted.");
      setDeleting(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't delete experience.",
      );
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <AdminSectionCard
      title={`Experiences (${sorted.length})`}
      description="Your timeline entries shown on the Profile and Experience pages."
      action={
        <div className="flex flex-wrap items-center gap-2">
          {sorted.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setBatchOpen(true)}
            >
              Batch edit
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() =>
              setEditing({
                open: true,
                isNew: true,
                item: makeBlankExperience(),
              })
            }
          >
            <PlusIcon />
            Add experience
          </Button>
        </div>
      }
    >
      {sorted.length === 0 ? (
        <EmptyState
          size="compact"
          title="No experiences yet"
          description="Add your first role or educational milestone."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {sorted.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {item.bannerImg ? (
                  <Image
                    src={item.bannerImg}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 shrink-0 rounded-md border object-cover"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                    <BriefcaseBusinessIcon className="size-4" aria-hidden />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[item.company, formatDateRange(item.dateFrom, item.dateTo)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit ${item.title}`}
                  onClick={() => setEditing({ open: true, isNew: false, item })}
                >
                  <PencilIcon className="size-3.5" aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Delete ${item.title}`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setDeleting(item)}
                >
                  <Trash2Icon className="size-3.5" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing.item && (
        <SingleExperienceEditorDialog
          open={editing.open}
          onOpenChange={(open) => setEditing((prev) => ({ ...prev, open }))}
          experience={editing.item}
          title={editing.isNew ? "Add experience" : "Edit experience"}
          onSave={handleSaveSingle}
        />
      )}

      <ExperiencesEditorDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        currentExperiences={experiences}
        onSave={(next) => persist(next, "Experiences updated.")}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        preventAutoClose
        pending={deletePending}
        title={`Delete "${deleting?.title ?? "experience"}"?`}
        description="This removes the experience entry from your profile."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </AdminSectionCard>
  );
}

/** Tab content for /admin/profile?tab=experience (Experiences, Skills, Services, Top Voices). */
export function ExperienceSkillsTab({
  personalInfo,
}: {
  personalInfo: PersonalInfoType;
}) {
  const skills = personalInfo.skills ?? [];
  const services = personalInfo.services ?? [];
  const topVoices = personalInfo.topVoices ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ExperiencesSection experiences={personalInfo.experiences ?? []} />

      <AdminSectionCard
        title={`Skills (${skills.length})`}
        description="Skill categories and technologies highlighted on your Skills and Profile pages."
        action={<SkillsEditorDialog currentSkills={skills} />}
      >
        {skills.length === 0 ? (
          <EmptyState
            size="compact"
            title="No skill categories yet"
            description="Use the edit button to organize your technical and domain skills."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {skills.map((cat) => (
              <div key={cat.id} className="rounded-lg border p-3.5">
                <p className="text-sm font-semibold">{cat.title}</p>
                {cat.description && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {cat.description}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {cat.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs font-medium text-foreground"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminSectionCard>

      <AdminSectionCard
        title={`Services (${services.length})`}
        description="Offerings displayed in the Providing Services section."
        action={<ServicesEditorDialog currentServices={services} />}
      >
        {services.length === 0 ? (
          <EmptyState
            size="compact"
            title="No services listed"
            description="Add the services you offer to clients or teams."
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {services.map((service) => (
              <span
                key={service}
                className="rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs font-medium text-foreground"
              >
                {service}
              </span>
            ))}
          </div>
        )}
      </AdminSectionCard>

      <AdminSectionCard
        title={`Top Voices (${topVoices.length})`}
        description="Testimonials and endorsements shown on your Profile page."
        action={<TestimonialsEditorDialog currentTestimonials={topVoices} />}
      >
        {topVoices.length === 0 ? (
          <EmptyState
            size="compact"
            title="No testimonials yet"
            description="Add quotes from teammates, clients, or mentors."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {topVoices.map((voice) => (
              <div key={voice.id} className="rounded-lg border p-3.5">
                <div className="flex items-center gap-2.5">
                  <PersonAvatar name={voice.name} src={voice.profileImg} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {voice.name}
                    </p>
                    {voice.company && (
                      <p className="truncate text-xs text-muted-foreground">
                        {voice.company}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                  {voice.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </AdminSectionCard>
    </div>
  );
}
