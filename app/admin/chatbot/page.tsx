import type { Metadata } from "next";
import {
  getChatbotAnalytics,
  getChatbotLogsPage,
} from "@/features/admin/chatbot-queries";
import {
  chatbotHref,
  parseAdminRange,
  parseChatbotOutcome,
} from "@/features/admin/constants";
import { assertOwner } from "@/features/admin/guard";
import { ChatbotLogsList } from "@/features/admin/components/AdminLists";
import {
  ChatbotOutcomeFilters,
  ChatbotStatTiles,
  ChatbotTrend,
} from "@/features/admin/components/ChatbotAnalytics";
import { RangeTabs } from "@/features/admin/components/OverviewCards";

export const metadata: Metadata = {
  title: "Chatbot",
  robots: { index: false, follow: false },
};

export default async function AdminChatbotPage({
  searchParams,
}: PageProps<"/admin/chatbot">) {
  await assertOwner();
  const params = await searchParams;
  const range = parseAdminRange(params.range);
  const outcome = parseChatbotOutcome(params.outcome);

  const [analytics, firstPage] = await Promise.all([
    getChatbotAnalytics(range),
    getChatbotLogsPage({ outcome }),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Chatbot</h1>
          <p className="text-sm text-muted-foreground">
            Visitor questions to JCM AI, last {range} days (Philippine time).
            Your own test chats are excluded.
          </p>
        </div>
        <RangeTabs range={range} href={(r) => chatbotHref(r, outcome)} />
      </div>

      <ChatbotStatTiles data={analytics} />

      <ChatbotTrend data={analytics} />

      <ChatbotOutcomeFilters range={range} active={outcome} />

      <ChatbotLogsList key={outcome} outcome={outcome} firstPage={firstPage} />
    </>
  );
}
