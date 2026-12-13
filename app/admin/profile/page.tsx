import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { AdminTabs } from "@/features/admin/components/AdminTabs";
import {
  PROFILE_TABS,
  parseProfileTab,
  profileTabHref,
} from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { getAllCertificates } from "@/features/certificates/queries";
import { CoreProfileForm } from "@/features/profile/components/admin/CoreProfileForm";
import { CredentialsTab } from "@/features/profile/components/admin/CredentialsTab";
import { ExperienceSkillsTab } from "@/features/profile/components/admin/ExperienceSkillsTab";
import { getPersonalInfo } from "@/features/profile/queries";
import { getResumes } from "@/features/resumes/queries";

export const metadata: Metadata = {
  title: "Profile",
  robots: { index: false, follow: false },
};

export default async function AdminProfilePage({
  searchParams,
}: PageProps<"/admin/profile">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const tab = parseProfileTab((await searchParams).tab);

  const tabItems = PROFILE_TABS.map((item) => ({
    key: item.value,
    label: item.label,
    href: profileTabHref(item.value),
    current: item.value === tab,
  }));

  const [personalInfo, credentials] = await Promise.all([
    tab !== "credentials" ? getPersonalInfo() : Promise.resolve(null),
    tab === "credentials"
      ? Promise.all([getAllCertificates(), getResumes()])
      : Promise.resolve(null),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Profile</h1>
          <p className="text-sm text-muted-foreground">
            Manage your portfolio details, experience, and credentials from one
            place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/posts">Manage posts</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/profile">
              View profile
              <ExternalLinkIcon />
            </Link>
          </Button>
        </div>
      </div>

      <AdminTabs ariaLabel="Profile sections" items={tabItems} dragScroll />

      {tab === "credentials" && credentials ? (
        <CredentialsTab
          certificates={credentials[0]}
          resumes={credentials[1]}
        />
      ) : !personalInfo ? (
        <EmptyState
          title="Profile not seeded yet"
          description="Seed the personalInfo table first to edit your portfolio details here."
        />
      ) : tab === "basic" ? (
        <CoreProfileForm personalInfo={personalInfo} />
      ) : (
        <ExperienceSkillsTab personalInfo={personalInfo} />
      )}
    </>
  );
}
