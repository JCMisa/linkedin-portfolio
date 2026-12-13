import type { PersonalInfoType } from "@/db/schema";
import { richTextToPlainText } from "@/lib/rich-text";
import { siteConfig, toMetaDescription } from "@/lib/seo";
import type { PublicResume } from "@/features/resumes/constants";

export interface LlmsProjectSummary {
  id: string;
  title: string;
  description: string | null;
  techStacks: string[] | null;
  liveLink: string | null;
  githubLink: string | null;
}

export interface BuildLlmsTxtInput {
  personalInfo: PersonalInfoType | null;
  featuredProjects: LlmsProjectSummary[];
  resumes: PublicResume[];
  totalProjects: number;
  totalCertificates: number;
}

function formatLocation(info: PersonalInfoType | null): string {
  if (!info) {
    return `${siteConfig.location.locality}, ${siteConfig.location.region}, ${siteConfig.location.country}`;
  }
  return [info.city, info.province, info.country].filter(Boolean).join(", ");
}

function formatSocialLinks(info: PersonalInfoType | null): string[] {
  const candidates: [string, string | undefined][] = [
    ["Website", siteConfig.url],
    ["GitHub", info?.githubLink || siteConfig.links.github],
    ["LinkedIn", info?.linkedinLink || siteConfig.links.linkedin],
    ["X", info?.xLink],
  ];
  return candidates
    .filter(([, url]) => Boolean(url && url.trim()))
    .map(([label, url]) => `- ${label}: ${url!.trim()}`);
}

/**
 * Generates an `llms.txt` Markdown document following the llms.txt specification
 * so AI assistants and search agents can read structured portfolio facts.
 */
export function buildLlmsTxt({
  personalInfo,
  featuredProjects,
  resumes,
  totalProjects,
  totalCertificates,
}: BuildLlmsTxtInput): string {
  const name = personalInfo?.name || siteConfig.name;
  const role = personalInfo?.industryRole || siteConfig.jobTitle;
  const about = personalInfo?.about
    ? toMetaDescription(richTextToPlainText(personalInfo.about), 400)
    : siteConfig.description;
  const location = formatLocation(personalInfo);

  const lines: string[] = [
    `# ${siteConfig.brandName} — ${name} (${siteConfig.shortName})`,
    "",
    `> ${role} based in ${location}. ${siteConfig.description}`,
    "",
    "## Summary",
    about,
    "",
    "## Key Pages",
    `- [Home & Project Feed](${siteConfig.url}/): Latest shipped projects and interactive updates.`,
    `- [Profile](${siteConfig.url}/profile): Full bio, skills, services, testimonials, and live GitHub activity.`,
    `- [Projects](${siteConfig.url}/projects): ${totalProjects} portfolio projects across web, mobile, and AI.`,
    `- [Experience](${siteConfig.url}/experiences): Career timeline, roles, and technical breakdown.`,
    `- [Certificates](${siteConfig.url}/certificates): ${totalCertificates} verified certifications and credentials.`,
    `- [Contact](${siteConfig.url}/contact): Contact form and JCM AI voice assistant.`,
  ];

  if (resumes.length > 0) {
    lines.push("", "## Resumes");
    for (const r of resumes) {
      lines.push(
        `- [${r.title}](${siteConfig.url}/resume/${r.slug})${r.isDefault ? " (Default)" : ""}`,
      );
    }
  }

  if (featuredProjects.length > 0) {
    lines.push("", "## Featured Projects");
    for (const p of featuredProjects) {
      const desc = p.description
        ? toMetaDescription(richTextToPlainText(p.description), 140)
        : "";
      const stack = p.techStacks?.length ? ` [${p.techStacks.join(", ")}]` : "";
      lines.push(
        `- [${p.title}](${siteConfig.url}/projects/${p.id})${stack}${desc ? `: ${desc}` : ""}`,
      );
    }
  }

  const skills = personalInfo?.skills ?? [];
  if (skills.length > 0) {
    lines.push("", "## Core Skills");
    for (const cat of skills) {
      lines.push(`- **${cat.title}**: ${cat.items.join(", ")}`);
    }
  }

  lines.push("", "## Links", ...formatSocialLinks(personalInfo), "");
  return lines.join("\n");
}
