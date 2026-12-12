import { MapPin, ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PersonalInfoType } from "@/db/schema";

const ProfileCard = ({ personalInfo }: { personalInfo: PersonalInfoType }) => {
  const currentExperience = personalInfo.experiences.find(
    (e) => !e.dateTo || e.dateTo === "",
  );

  return (
    <div className="overflow-hidden rounded-lg bg-card">
      {/* Cover photo */}
      {personalInfo.coverImg ? (
        <div className="relative h-16 w-full overflow-hidden bg-muted sm:h-20">
          <Image
            src={personalInfo.coverImg}
            alt=""
            fill
            sizes="320px"
            className="object-cover object-center"
          />
        </div>
      ) : (
        <div className="relative h-16 bg-linear-to-r from-primary/80 to-primary sm:h-20" />
      )}

      {/* Avatar */}
      <div className="relative z-10 -mt-8 px-4 sm:-mt-9">
        {personalInfo.profileImg ? (
          <Image
            src={personalInfo.profileImg}
            alt=""
            width={128}
            height={128}
            className="size-16 rounded-full border-4 border-card bg-card object-cover sm:size-18"
          />
        ) : (
          <div className="flex size-16 items-center justify-center rounded-full border-4 border-card bg-accent text-2xl font-bold text-primary sm:size-18">
            JC
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4 pt-2">
        <Link
          href={"/profile"}
          translate="no"
          className="text-base font-semibold text-foreground transition-all duration-200 ease-linear hover:underline hover:opacity-[0.8]"
        >
          {personalInfo.name}
        </Link>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {personalInfo.industryRole}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" />
          {personalInfo.city}, {personalInfo.province}
        </p>

        {/* Current role */}
        {currentExperience && (
          <div className="mt-3 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground">Current</p>
            <div className="flex items-center gap-2">
              <Image
                src={currentExperience.bannerImg || "/empty-img.webp"}
                alt={currentExperience.title}
                width={28}
                height={28}
                className="size-5 shrink-0 rounded-sm object-cover sm:size-6"
              />
              <p className="mt-0.5 text-sm font-medium text-foreground">
                {currentExperience.title}
              </p>
            </div>
          </div>
        )}

        <Link
          href="/profile"
          className="mt-3 flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          View full profile <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
};

export default ProfileCard;
