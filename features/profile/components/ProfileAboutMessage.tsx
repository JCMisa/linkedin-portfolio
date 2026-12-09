import { LinkPreview } from "@/components/ui/link-preview";
import type { PersonalInfoType } from "@/db/schema";
import { EditAboutMessageDialog } from "@/features/profile/components/dialogs/admin-dialogs";
import {
  normalizeAboutHtml,
  parseAndSanitizeAbout,
} from "@/features/profile/lib/sanitize-about";
import { getPersonalInfo } from "@/features/profile/queries";
import { AdminOnly } from "@/features/users/components/AdminOnly";
import { ProfileAboutContent } from "./ProfileAboutContent";

const FALLBACK_ABOUT = `My journey in tech began with a passion for building things that matter. I've had the opportunity to develop responsive web and mobile applications for clients, achieving a 90% client retention rate by utilizing Next.js, React Native, and .NET frameworks. I enjoy architecting solutions from the ground up, whether it's optimizing database schemas with tools like MySQL and PostgreSQL or developing robust RESTful APIs with .NET Web API and FastAPI with Modal to ensure seamless service integration.

I also have a background in data analytics and simple bookkeeping, using tools like Python, Pandas, and Excel to deliver actionable insights that have increased client decision-making efficiency by 40%. My skills also extend to virtual assistance, where I've crafted designs with Canva, managed social media, and edited videos and podcasts to boost engagement and quality. I'm also a fast learner, always eager to explore new technologies, from CMS platforms like WordPress to e-commerce solutions like Shopify.

I'm constantly working on new projects that showcase my skills, like TechTrail, an AI-powered learning management system, Zeno, a real-time code editor, and Odeon, a web application that help users craft music powered by AI. I've also earned multiple certifications in areas such as AWS, Project Management, and Business Analytics.`;

const ProfileAboutMessage = async () => {
  const personalInfo: PersonalInfoType | null = await getPersonalInfo();

  if (!personalInfo) {
    return null;
  }

  const normalizedHtml = normalizeAboutHtml(
    personalInfo.about || FALLBACK_ABOUT,
  );
  const nodes = parseAndSanitizeAbout(normalizedHtml);

  return (
    <section
      aria-labelledby="about-heading"
      className="w-full rounded-lg bg-card p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="about-heading" className="text-xl font-semibold">
          About
        </h2>
        <AdminOnly>
          <EditAboutMessageDialog currentAbout={personalInfo.about || ""} />
        </AdminOnly>
      </div>

      <ProfileAboutContent nodes={nodes} />

      <div className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
        I&apos;m always looking for opportunities to learn and collaborate on
        innovative projects. Feel free to connect on{" "}
        <LinkPreview
          url={
            personalInfo.linkedinLink ||
            "https://www.linkedin.com/in/john-carlo-misa-80a1b5208/"
          }
          className="font-semibold text-primary"
        >
          LinkedIn
        </LinkPreview>{" "}
        or explore my work on my{" "}
        <LinkPreview
          url={
            personalInfo.portfolioLink || "https://jcm-portfolio.vercel.app/"
          }
          className="font-semibold text-primary"
        >
          portfolio
        </LinkPreview>{" "}
        and{" "}
        <LinkPreview
          url={personalInfo.githubLink || "https://github.com/JCMisa"}
          className="font-semibold text-primary"
        >
          GitHub
        </LinkPreview>
        .
      </div>
    </section>
  );
};

export default ProfileAboutMessage;
