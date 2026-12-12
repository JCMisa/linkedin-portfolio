import { Skeleton } from "@/components/ui/skeleton";
import { PageSkeleton } from "@/components/shared/skeletons";
import {
  AssistantGuideSkeleton,
  CallStageSkeleton,
} from "@/features/contact/components/AssistantSkeletons";
import { ChatHistorySkeleton } from "@/features/chatbot/components/MyChatHistory";

/** Voice assistant: heading, call card and guide column. */
export default function AssistantLoading() {
  return (
    <PageSkeleton className="px-4 pt-19.25 pb-16 md:px-6 lg:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <CallStageSkeleton />
          <AssistantGuideSkeleton />
        </div>
        <ChatHistorySkeleton />
      </div>
    </PageSkeleton>
  );
}
