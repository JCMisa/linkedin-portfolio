"use client";

import { EditIconButton } from "@/components/forms/EditIconButton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CameraIcon, DownloadIcon, ShieldCheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getActionError, type ActionResult } from "@/lib/action-result";
import { useCurrentUser } from "@/features/users/hooks";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  updateProfileImage,
  updateCoverImage,
  updateExperiences,
  updateName,
  updateIndustryRole,
  updateContactInfo,
} from "@/features/profile/actions";
import { PersonalInfoType } from "@/db/schema";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { showConfetti } from "@/lib/confetti";
import {
  ContactInfoEditorDialog,
  ExperiencesEditorDialog,
  ImageEditorDialog,
  TextFieldEditorDialog,
} from "@/features/profile/components/dialogs/admin-dialogs";
import type { ExperiencesType } from "@/db/schema";
import type { ContactInfoInput } from "../schemas";
import type { PublicResume } from "@/features/resumes/constants";
import { ResumeMenu } from "@/features/resumes/components/ResumeMenu";
import { ProfileHighlightCarousel } from "./ProfileHighlightCarousel";

interface ProfileBasicInfoProps {
  personalInfo: PersonalInfoType;
  resumes: PublicResume[];
  projectsCount: number;
  certificatesCount: number;
  backdrop?: ReactNode;
}

const ProfileBasicInfo = ({
  personalInfo: initialPersonalInfo,
  resumes,
  projectsCount,
  certificatesCount,
  backdrop,
}: ProfileBasicInfoProps) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCoverDialogOpen, setIsCoverDialogOpen] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [isExperiencesDialogOpen, setIsExperiencesDialogOpen] = useState(false);
  const [isNameDialogOpen, setIsNameDialogOpen] = useState(false);
  const [isIndustryRoleDialogOpen, setIsIndustryRoleDialogOpen] =
    useState(false);
  const [isContactInfoDialogOpen, setIsContactInfoDialogOpen] = useState(false);
  const router = useRouter();
  const [personalInfo, setPersonalInfo] =
    useState<PersonalInfoType>(initialPersonalInfo);
  const { isAdmin: isOwner } = useCurrentUser();

  /**
   * Applies an action result: on success merges the returned fields into local
   * state and refreshes server components; on failure throws so the editor
   * dialog can show the message.
   */
  const save = <T extends Partial<PersonalInfoType>>(
    result: ActionResult<T>,
    successMessage: string,
  ) => {
    const error = getActionError(result);
    if (error || !result?.data)
      throw new Error(error ?? "Couldn't save. Please try again.");
    const patch = result.data;
    setPersonalInfo((prev) => ({ ...prev, ...patch }));
    router.refresh();
    toast.success(successMessage);
    showConfetti();
  };

  const handleCoverImageSave = async (imageUrl: string | null) =>
    save(await updateCoverImage({ imageUrl }), "Cover image updated.");

  const handleProfileImageSave = async (imageUrl: string | null) =>
    save(await updateProfileImage({ imageUrl }), "Profile photo updated.");

  const handleExperiencesSave = async (
    experiences: PersonalInfoType["experiences"],
  ) => save(await updateExperiences({ experiences }), "Experience updated.");

  const handleNameSave = async (name: string) =>
    save(await updateName({ name }), "Name updated.");

  const handleIndustryRoleSave = async (industryRole: string) =>
    save(await updateIndustryRole({ industryRole }), "Headline updated.");

  const handleContactInfoSave = async (contactInfo: ContactInfoInput) =>
    save(await updateContactInfo(contactInfo), "Contact info updated.");

  const displayCoverImage = personalInfo?.coverImg || "/empty-img.webp";
  const displayProfileImage = personalInfo?.profileImg || "/empty-img.webp";

  // Latest experience: no end date (ongoing) first, then the latest end date,
  // then the latest start. Compares stored dates only (no "now"), so the card
  // can prerender into the static shell.
  let latestExperience: ExperiencesType | null = null;
  if (
    personalInfo?.experiences &&
    Array.isArray(personalInfo.experiences) &&
    personalInfo.experiences.length > 0
  ) {
    const endTime = (e: ExperiencesType) =>
      e.dateTo ? new Date(e.dateTo).getTime() : Number.POSITIVE_INFINITY;
    const startTime = (e: ExperiencesType) =>
      new Date(e.dateFrom || 0).getTime();
    const sorted = [...personalInfo.experiences].sort(
      (a, b) => endTime(b) - endTime(a) || startTime(b) - startTime(a),
    );
    latestExperience = sorted[0];
  }

  return (
    <section
      aria-labelledby="profile-name"
      className="relative flex w-full flex-col overflow-hidden rounded-lg bg-card"
    >
      {/* cover banner */}
      <div className="relative h-52 w-full overflow-hidden bg-muted lg:h-56">
        <Image
          src={displayCoverImage}
          alt=""
          preload
          fill
          sizes="(max-width: 1279px) 100vw, 920px"
          className="object-cover object-center"
        />

        {backdrop}

        {isOwner && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Edit cover photo"
                onClick={() => setIsCoverDialogOpen(true)}
                className="absolute top-3 right-3 z-20 flex size-8 flex-none cursor-pointer items-center justify-center rounded-full border bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card"
              >
                <CameraIcon className="size-4" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Edit cover photo</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* profile photo + top-right intro pencil */}
      <div className="relative z-20 flex items-end justify-between px-4 sm:px-6">
        <div className="relative -mt-12 w-fit sm:-mt-18 lg:-mt-20">
          <button
            type="button"
            aria-label="View profile photo"
            onClick={() => setIsProfileOpen(true)}
            className="block cursor-zoom-in rounded-full"
          >
            <Image
              src={displayProfileImage}
              alt={`Profile photo of ${personalInfo?.name}`}
              width={320}
              height={320}
              preload
              className="size-24 rounded-full border-4 border-card bg-card object-cover sm:size-36 lg:size-40"
            />
          </button>
          {isOwner && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="Edit profile photo"
                  onClick={() => setIsProfileDialogOpen(true)}
                  className="absolute right-0.5 bottom-0.5 z-20 flex size-8 flex-none cursor-pointer items-center justify-center rounded-full border-2 border-card bg-card text-foreground shadow-sm transition-colors hover:bg-accent"
                >
                  <CameraIcon className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Edit profile photo</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {isOwner && (
          <div className="pt-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <EditIconButton label="Edit intro" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setIsNameDialogOpen(true)}>
                  Edit name
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => setIsIndustryRoleDialogOpen(true)}
                >
                  Edit headline
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => setIsContactInfoDialogOpen(true)}
                >
                  Edit location & contact info
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => setIsExperiencesDialogOpen(true)}
                >
                  Edit experience
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* profile info */}
      <div className="w-full px-4 pt-3 pb-5 sm:px-6 sm:pb-6">
        <div className="flex flex-col items-start justify-between gap-4 lg:flex-row">
          <div className="min-w-0 flex-1 space-y-1.5">
            {isOwner ? (
              <Tooltip>
                <TooltipTrigger asChild disabled={!isOwner}>
                  <h1
                    id="profile-name"
                    translate="no"
                    className="w-fit text-2xl font-semibold sm:text-[26px]"
                  >
                    <button
                      type="button"
                      onClick={() => setIsNameDialogOpen(true)}
                      className="cursor-pointer rounded-sm text-left hover:opacity-80"
                    >
                      {personalInfo?.name}
                    </button>
                  </h1>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Edit name</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <h1
                id="profile-name"
                translate="no"
                className="text-2xl font-semibold sm:text-[26px]"
              >
                {personalInfo?.name}
              </h1>
            )}

            <div className="flex w-fit items-center gap-1 rounded-full border border-dashed border-primary px-3 py-0.5 text-primary">
              <ShieldCheckIcon className="size-4 text-primary" />
              <p className="text-xs font-semibold sm:text-sm">Profile Owner</p>
            </div>

            {isOwner ? (
              <Tooltip>
                <TooltipTrigger asChild disabled={!isOwner}>
                  <button
                    type="button"
                    onClick={() => setIsIndustryRoleDialogOpen(true)}
                    className="w-fit cursor-pointer rounded-sm text-left text-base hover:opacity-80 sm:text-[17px]"
                  >
                    {personalInfo?.industryRole || "Full-stack Developer 🚀"}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Edit industry role</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <p className="text-base sm:text-[17px]">
                {personalInfo?.industryRole || "Full-stack Developer 🚀"}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
              <span className="text-sm text-muted-foreground">
                {personalInfo?.city}, {personalInfo?.province},{" "}
                {personalInfo?.country}
              </span>
              <span aria-hidden className="text-sm text-muted-foreground">
                ·
              </span>
              <Link
                href="/contact"
                className="cursor-pointer text-sm font-semibold text-primary hover:underline"
              >
                Contact info
              </Link>
            </div>

            {/* number of connections */}
            <p className="text-sm font-semibold text-primary">
              500+ connections
            </p>
          </div>

          {/* experience and education */}
          <div className="flex w-full shrink-0 flex-col gap-3 lg:w-auto lg:max-w-xs">
            {/* latest experience */}
            {latestExperience ? (
              <div
                key={latestExperience.id || "latest"}
                className="flex items-center gap-2.5"
              >
                {latestExperience.bannerImg ? (
                  <Image
                    src={latestExperience.bannerImg}
                    alt=""
                    width={32}
                    height={32}
                    className="size-8 shrink-0 rounded-sm object-cover"
                  />
                ) : (
                  <div className="size-8 shrink-0 rounded-sm bg-muted" />
                )}
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => setIsExperiencesDialogOpen(true)}
                    className="min-w-0 cursor-pointer rounded-sm text-left text-sm leading-snug font-semibold hover:opacity-80 sm:text-base"
                  >
                    {latestExperience.title || "Untitled experience"}
                  </button>
                ) : (
                  <p className="min-w-0 text-sm leading-snug font-semibold sm:text-base">
                    {latestExperience.title || "Untitled experience"}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Image
                  src="/empty-img.webp"
                  alt=""
                  width={32}
                  height={32}
                  className="size-8 shrink-0 rounded-sm object-cover"
                />
                <p className="min-w-0 text-sm leading-snug font-semibold sm:text-base">
                  Independent Full-Stack Developer
                </p>
              </div>
            )}

            {/* latest education */}
            <div className="flex items-center gap-2.5">
              <Image
                src="/lspu-logo.png"
                alt=""
                width={32}
                height={32}
                className="size-8 shrink-0 rounded-sm object-contain"
              />
              <p className="min-w-0 text-sm leading-snug font-semibold sm:text-base">
                Laguna State Polytechnic University - San Pablo City
              </p>
            </div>
          </div>
        </div>

        {/* action row: contact + resumes */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button asChild size="default">
            <Link href="/contact">Message</Link>
          </Button>
          <ResumeMenu
            resumes={resumes}
            align="start"
            trigger={
              <Button variant="outline" size="default">
                <DownloadIcon className="size-4" aria-hidden />
                Resume
              </Button>
            }
          />
        </div>

        <ProfileHighlightCarousel
          city={personalInfo?.city}
          province={personalInfo?.province}
          projectsCount={projectsCount}
          certificatesCount={certificatesCount}
          defaultResumeSlug={
            resumes.find((r) => r.isDefault)?.slug ?? resumes[0]?.slug
          }
        />
      </div>

      {/* profile image full screen view */}
      <Dialog open={isProfileOpen} onOpenChange={setIsProfileOpen}>
        <DialogContent className="w-auto max-w-[min(90vw,40rem)] border-none bg-transparent p-0 shadow-none">
          <DialogTitle className="sr-only">
            Profile photo of {personalInfo?.name}
          </DialogTitle>
          <Image
            src={displayProfileImage}
            alt={`Profile photo of ${personalInfo?.name}`}
            width={640}
            height={640}
            className="h-auto max-h-[85vh] w-full rounded-lg object-contain"
          />
        </DialogContent>
      </Dialog>

      {/* Image Editor Dialogs */}
      {isOwner && (
        <>
          <ImageEditorDialog
            open={isCoverDialogOpen}
            onOpenChange={setIsCoverDialogOpen}
            currentImageUrl={personalInfo?.coverImg || null}
            onSave={handleCoverImageSave}
            title="Edit cover photo"
            description="Upload a new cover photo or delete the current one"
            folder="jcm/cover"
          />
          <ImageEditorDialog
            open={isProfileDialogOpen}
            onOpenChange={setIsProfileDialogOpen}
            currentImageUrl={personalInfo?.profileImg || null}
            onSave={handleProfileImageSave}
            title="Edit profile photo"
            description="Upload a new profile photo or delete the current one"
            folder="jcm/profile"
          />
          <ExperiencesEditorDialog
            open={isExperiencesDialogOpen}
            onOpenChange={setIsExperiencesDialogOpen}
            currentExperiences={personalInfo.experiences ?? []}
            onSave={handleExperiencesSave}
          />
          <TextFieldEditorDialog
            open={isNameDialogOpen}
            onOpenChange={setIsNameDialogOpen}
            title="Edit name"
            label="Name"
            value={personalInfo.name}
            maxLength={100}
            onSave={handleNameSave}
          />
          <TextFieldEditorDialog
            open={isIndustryRoleDialogOpen}
            onOpenChange={setIsIndustryRoleDialogOpen}
            title="Edit industry role"
            label="Industry role"
            placeholder="e.g. Front-End Developer"
            value={personalInfo.industryRole}
            maxLength={150}
            onSave={handleIndustryRoleSave}
          />
          <ContactInfoEditorDialog
            open={isContactInfoDialogOpen}
            onOpenChange={setIsContactInfoDialogOpen}
            values={{
              city: personalInfo.city,
              province: personalInfo.province,
              country: personalInfo.country,
              email: personalInfo.email,
              contactNumber: personalInfo.contactNumber,
              linkedinLink: personalInfo.linkedinLink,
              portfolioLink: personalInfo.portfolioLink,
              githubLink: personalInfo.githubLink,
              facebookLink: personalInfo.facebookLink,
              instagramLink: personalInfo.instagramLink,
              xLink: personalInfo.xLink,
            }}
            onSave={handleContactInfoSave}
          />
        </>
      )}
    </section>
  );
};

export default ProfileBasicInfo;
