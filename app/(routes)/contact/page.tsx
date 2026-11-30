import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getPersonalInfo } from "@/features/profile/queries";
import { AssistantCard } from "@/features/concerns/components/AssistantCard";
import { ConcernForm } from "@/features/concerns/components/ConcernForm";
import { ContactDetails } from "@/features/concerns/components/ContactDetails";
import { ContactHero } from "@/features/concerns/components/ContactHero";
import InquiryInsights from "@/features/concerns/components/InquiryInsights";
import { MyConcerns } from "@/features/concerns/components/MyConcerns";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "Hire John Carlo Misa for web, mobile and AI development or virtual assistance. Send a message or talk to the AI voice assistant. Based in the Philippines.",
  path: "/contact",
  keywords: [
    "hire full-stack developer",
    "freelance developer Philippines",
    "Next.js freelancer",
    "AI integration services",
    "virtual assistant",
  ],
});

const ContactPage = async () => {
  const personalInfo = await getPersonalInfo();
  if (!personalInfo) return null;

  return (
    <main id="main-content" className="relative px-6 py-18 md:px-10 lg:px-16">
      <div className="mx-auto flex max-w-7xl flex-col gap-4">
        <ContactHero info={personalInfo} />

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Messages: write, track, stats */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-7 xl:col-span-8">
            <ConcernForm />
            <MyConcerns />
            <InquiryInsights />
          </div>

          {/* Other ways to reach out */}
          <aside
            aria-label="Other ways to reach John"
            className="flex min-w-0 flex-col gap-4 lg:col-span-5 xl:col-span-4"
          >
            <AssistantCard />
            <ContactDetails info={personalInfo} />
          </aside>
        </div>
      </div>
    </main>
  );
};

export default ContactPage;
