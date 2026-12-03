import { AuthCardSkeleton } from "@/components/shared/AuthCardSkeleton";

/** Stands in for the form only: (auth)/layout.tsx keeps the rest on screen. */
export default function AuthLoading() {
  return (
    <div aria-busy="true" className="flex w-full justify-center">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <AuthCardSkeleton />
    </div>
  );
}
