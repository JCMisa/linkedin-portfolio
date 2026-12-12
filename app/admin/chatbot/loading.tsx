import { ChatbotSkeleton } from "@/features/admin/components/ChatbotAnalytics";

/** Inside the admin frame: chatbot analytics are loading. */
export default function AdminChatbotLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <ChatbotSkeleton />
    </div>
  );
}
