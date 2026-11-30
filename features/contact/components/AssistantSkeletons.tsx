import { Skeleton } from "@/components/ui/skeleton";

/** The call card while the session is checked (same frame as VoiceAgent). */
export function CallStageSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <div className="flex min-h-[24rem] flex-col items-center justify-center gap-8 px-4 py-10 sm:min-h-[28rem]">
        <Skeleton className="size-48 rounded-full" />
        <Skeleton className="h-12 w-56 rounded-full" />
      </div>
    </div>
  );
}

/** The guide column while the page loads. */
export function AssistantGuideSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
        <Skeleton className="h-5 w-36" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="size-9 rounded-md" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-36 w-full rounded-lg" />
      <Skeleton className="h-24 w-full rounded-lg" />
    </div>
  );
}
