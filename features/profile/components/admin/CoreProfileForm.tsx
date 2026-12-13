"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon, RotateCcwIcon, SaveIcon } from "lucide-react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { ImageUploadField } from "@/components/forms/ImageUploadField";
import { RichTextEditor } from "@/components/forms/RichTextEditor";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { PersonalInfoType } from "@/db/schema";
import { showConfetti } from "@/lib/confetti";
import { applyActionResult } from "@/lib/form-errors";
import { normalizeRichTextHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { updateCoreProfile } from "../../actions";
import { ABOUT_MAX_PLAIN_LENGTH } from "../../constants";
import { coreProfileSchema, type CoreProfileInput } from "../../schemas";

type ScalarFieldName = Exclude<
  keyof CoreProfileInput,
  "profileImg" | "coverImg" | "about"
>;

interface FieldSpec {
  name: ScalarFieldName;
  label: string;
  placeholder: string;
  type?: string;
  spanFull?: boolean;
}

const IDENTITY_FIELDS: FieldSpec[] = [
  { name: "name", label: "Full name", placeholder: "John Carlo S. Misa" },
  {
    name: "industryRole",
    label: "Industry role",
    placeholder: "Fullstack Developer",
  },
];

const CONTACT_FIELDS: FieldSpec[] = [
  { name: "city", label: "City", placeholder: "San Pablo City" },
  { name: "province", label: "Province", placeholder: "Laguna" },
  { name: "country", label: "Country", placeholder: "Philippines" },
  {
    name: "email",
    label: "Public email",
    placeholder: "email@example.com",
    type: "email",
  },
  {
    name: "contactNumber",
    label: "Phone number",
    placeholder: "+63 9xx xxx xxxx",
    type: "tel",
  },
];

const SOCIAL_FIELDS: FieldSpec[] = [
  {
    name: "portfolioLink",
    label: "Portfolio",
    placeholder: "https://yourportfolio.com",
  },
  {
    name: "linkedinLink",
    label: "LinkedIn",
    placeholder: "https://linkedin.com/in/username",
  },
  {
    name: "githubLink",
    label: "GitHub",
    placeholder: "https://github.com/username",
  },
  {
    name: "facebookLink",
    label: "Facebook",
    placeholder: "https://facebook.com/username",
  },
  {
    name: "instagramLink",
    label: "Instagram",
    placeholder: "https://instagram.com/username",
  },
  {
    name: "xLink",
    label: "X (Twitter)",
    placeholder: "https://x.com/username",
  },
];

function toCoreValues(info: PersonalInfoType): CoreProfileInput {
  return {
    profileImg: info.profileImg || null,
    coverImg: info.coverImg || null,
    name: info.name,
    industryRole: info.industryRole,
    city: info.city,
    province: info.province,
    country: info.country,
    email: info.email,
    contactNumber: info.contactNumber,
    linkedinLink: info.linkedinLink,
    portfolioLink: info.portfolioLink,
    githubLink: info.githubLink,
    facebookLink: info.facebookLink,
    instagramLink: info.instagramLink,
    xLink: info.xLink,
    about: normalizeRichTextHtml(info.about),
  };
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg bg-card p-4 sm:p-6">
      <div className="mb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && (
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function FieldGridSection({
  title,
  description,
  fields,
  form,
}: {
  title: string;
  description: string;
  fields: FieldSpec[];
  form: UseFormReturn<CoreProfileInput>;
}) {
  return (
    <SectionCard title={title} description={description}>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ name, label, placeholder, type, spanFull }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem className={cn(spanFull && "sm:col-span-2")}>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <Input type={type} placeholder={placeholder} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function PhotosSection({
  form,
  onUploadingChange,
}: {
  form: UseFormReturn<CoreProfileInput>;
  onUploadingChange: (slot: "profile" | "cover", active: boolean) => void;
}) {
  return (
    <SectionCard
      title="Photos"
      description="Your avatar and fallback cover banner (the live GitHub grid appears when configured)."
    >
      <div className="grid gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <FormField
          control={form.control}
          name="profileImg"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Profile photo</FormLabel>
              <FormControl>
                <ImageUploadField
                  value={field.value}
                  onChange={field.onChange}
                  folder="jcm/profile"
                  variant="avatar"
                  avatarSize="lg"
                  allowClear
                  onUploadingChange={(active) =>
                    onUploadingChange("profile", active)
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="coverImg"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cover banner</FormLabel>
              <FormControl>
                <ImageUploadField
                  value={field.value}
                  onChange={field.onChange}
                  folder="jcm/cover"
                  variant="media"
                  previewClassName="aspect-4/1"
                  allowClear
                  onUploadingChange={(active) =>
                    onUploadingChange("cover", active)
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </SectionCard>
  );
}

/** Unified editor for all scalar PersonalInfo fields (photos, intro, contact, links, About). */
export function CoreProfileForm({
  personalInfo,
}: {
  personalInfo: PersonalInfoType;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState({ profile: false, cover: false });
  const form = useForm<CoreProfileInput>({
    resolver: zodResolver(coreProfileSchema),
    defaultValues: toCoreValues(personalInfo),
  });

  const isUploading = uploading.profile || uploading.cover;
  const { isDirty, isSubmitting } = form.formState;

  const setUploadState = (slot: "profile" | "cover", active: boolean) => {
    setUploading((prev) => ({ ...prev, [slot]: active }));
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await updateCoreProfile(values);
    const error = applyActionResult(form, res);
    if (error) return void toast.error(error);

    if (res?.data) {
      form.reset({
        ...res.data,
        profileImg: res.data.profileImg || null,
        coverImg: res.data.coverImg || null,
        about: normalizeRichTextHtml(res.data.about),
      });
    }
    toast.success("Profile updated.");
    showConfetti();
    router.refresh();
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <PhotosSection form={form} onUploadingChange={setUploadState} />

        <FieldGridSection
          title="Identity"
          description="Shown at the top of your portfolio profile and hero cards."
          fields={IDENTITY_FIELDS}
          form={form}
        />

        <FieldGridSection
          title="Location & contact"
          description="Where you are based and how recruiters or clients can reach you."
          fields={CONTACT_FIELDS}
          form={form}
        />

        <FieldGridSection
          title="Social links"
          description="Links shown in your Contact info dialog and footer."
          fields={SOCIAL_FIELDS}
          form={form}
        />

        <SectionCard
          title="About"
          description="Your professional summary, shown in the About section."
        >
          <FormField
            control={form.control}
            name="about"
            render={({ field }) => (
              <FormItem>
                <FormLabel htmlFor="admin-about-editor" className="sr-only">
                  About
                </FormLabel>
                <FormControl>
                  <RichTextEditor
                    id="admin-about-editor"
                    value={field.value}
                    onChange={field.onChange}
                    maxLength={ABOUT_MAX_PLAIN_LENGTH}
                    minHeightClassName="min-h-60"
                    ariaLabel="About"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </SectionCard>

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card/95 px-4 py-3 backdrop-blur-sm">
          <p className="text-xs text-muted-foreground">
            {isUploading
              ? "Waiting for image upload…"
              : isDirty
                ? "You have unsaved changes."
                : "All changes saved."}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!isDirty || isSubmitting || isUploading}
              onClick={() => form.reset()}
            >
              <RotateCcwIcon />
              Reset
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploading}>
              {isSubmitting ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <SaveIcon />
              )}
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}

/** Skeleton mirroring CoreProfileForm while /admin/profile loads. */
export function ProfileCmsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-4 border-b pb-2.5">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-36" />
      </div>
      {[1, 2, 3].map((card) => (
        <div key={card} className="space-y-4 rounded-lg bg-card p-6">
          <Skeleton className="h-5 w-36" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
