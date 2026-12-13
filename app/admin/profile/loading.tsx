import { ProfileCmsSkeleton } from "@/features/profile/components/admin/CoreProfileForm";

/** Inside the admin frame: profile CMS data is loading. */
export default function AdminProfileLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <ProfileCmsSkeleton />
    </div>
  );
}
