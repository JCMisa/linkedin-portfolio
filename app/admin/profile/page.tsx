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
import { CoreProfileForm } from "@/features/profile/components/admin/CoreProfileForm";
import { getPersonalInfo } from "@/features/profile/queries";

export const metadata: Metadata = {
  title: "Profile",
  robots: { index: false, follow: false },
};

function TabLinkCard({
  title,
  description,
  links,
}: {
  title: string;
  description: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-card p-6">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {links.map((item) => (
          <Button key={item.href} variant="outline" size="sm" asChild>
            <Link href={item.href}>
              {item.label}
              <ExternalLinkIcon />
            </Link>
          </Button>
        ))}
      </div>
    </div>
  );
}

export default async function AdminProfilePage({
  searchParams,
}: PageProps<"/admin/profile">) {
  // Its own check: the layout's runs in parallel and can't protect this data
  await assertOwner();
  const tab = parseProfileTab((await searchParams).tab);
  const personalInfo = await getPersonalInfo();

  const tabItems = PROFILE_TABS.map((item) => ({
    key: item.value,
    label: item.label,
    href: profileTabHref(item.value),
    current: item.value === tab,
  }));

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

      {!personalInfo ? (
        <EmptyState
          title="Profile not seeded yet"
          description="Seed the personalInfo table first to edit your portfolio details here."
        />
      ) : tab === "basic" ? (
        <CoreProfileForm personalInfo={personalInfo} />
      ) : tab === "experience" ? (
        <TabLinkCard
          title="Experience & skills"
          description="Inline management for Experiences, Skills, Services, and Top Voices is planned for Phase 2. You can currently edit them directly on your public pages."
          links={[
            { href: "/experiences", label: "Edit experiences" },
            { href: "/profile", label: "Edit skills, services & testimonials" },
          ]}
        />
      ) : (
        <TabLinkCard
          title="Certificates & resumes"
          description="Inline management for Certificates and Resumes is planned for Phase 2. You can currently manage them directly from these pages."
          links={[
            { href: "/certificates", label: "Manage certificates" },
            { href: "/profile", label: "Manage resumes" },
          ]}
        />
      )}
    </>
  );
}
