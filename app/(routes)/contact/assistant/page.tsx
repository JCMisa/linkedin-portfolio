import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AssistantGuide } from "@/features/contact/components/AssistantGuide";
import VoiceAgent from "@/features/contact/components/VoiceAgent";
import { CallStageSkeleton } from "@/features/contact/components/AssistantSkeletons";
import {
  ChatHistorySkeleton,
  MyChatHistory,
} from "@/features/chatbot/components/MyChatHistory";
import { getMyChatLogs } from "@/features/chatbot/queries";
import { getSessionUser } from "@/lib/auth";
import { signInHref } from "@/lib/sign-in-href";

export const metadata: Metadata = {
  title: "AI Assistant",
  robots: { index: false, follow: false },
};

const ContactAssistant = () => {
  return (
    <main id="main-content" className="px-4 pt-19.25 pb-16 md:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Talk to JCM</h1>
          <p className="text-sm text-muted-foreground">
            A short voice call that turns into a clear message for John Carlo.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* The call stage needs the signed-in user, so it streams in */}
          <Suspense fallback={<CallStageSkeleton />}>
            <AssistantStage />
          </Suspense>
          <aside aria-label="About the call">
            <AssistantGuide />
          </aside>
        </div>

        <Suspense fallback={<ChatHistorySkeleton />}>
          <ChatHistoryStage />
        </Suspense>
      </div>
    </main>
  );
};

async function AssistantStage() {
  // This page's own check: proxy.ts has no route rules
  const user = await getSessionUser();
  if (!user) redirect(signInHref("/contact/assistant"));

  return <VoiceAgent userName={user.name} credits={user.remainingContactReq} />;
}

async function ChatHistoryStage() {
  const user = await getSessionUser();
  if (!user) return null;

  const logs = await getMyChatLogs(user.id);
  return <MyChatHistory initialLogs={logs} />;
}

export default ContactAssistant;
