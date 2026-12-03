import { AuthCardSkeleton } from "@/components/shared/AuthCardSkeleton";

/** Stands in for the form only: the route's layout keeps the rest on screen. */
export function AuthFormLoading() {
  return (
    <div aria-busy="true" className="flex w-full justify-center">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <AuthCardSkeleton />
    </div>
  );
}
