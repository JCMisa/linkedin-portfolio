import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder shaped like Clerk's flush sign-in / sign-up form. */
export function AuthCardSkeleton() {
  return (
    <div className="w-full space-y-5">
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-10 rounded-full" />
        <Skeleton className="h-10 rounded-full" />
      </div>
      <Skeleton className="h-3 w-full" />
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-10 w-full rounded-full" />
      <Skeleton className="mx-auto h-3 w-48" />
    </div>
  );
}
