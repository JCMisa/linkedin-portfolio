import Navbar from "@/components/layout/Navbar";
import AIChatbot from "@/features/chatbot/components/AIChatbot";
import { RestoreLanguage } from "@/features/translation/components/RestoreLanguage";

/**
 * The main navbar and the floating JCM AI button. Rendered by each section's
 * layout ((routes), admin, resume) and by the root error and 404 pages, but
 * not by the auth pages, which have their own header (features/auth).
 */
export function SiteChrome() {
  return (
    <>
      <Navbar />
      <RestoreLanguage />
      <div className="fixed right-3 bottom-3 z-40">
        <AIChatbot />
      </div>
    </>
  );
}
