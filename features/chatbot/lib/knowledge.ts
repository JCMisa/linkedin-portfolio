import "server-only";
import { asc, desc, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  Certificates,
  PersonalInfo,
  Projects,
  Resumes,
  type ExperiencesType,
  type SkillsType,
  type TopVoicesType,
} from "@/db/schema";
import { CERTIFICATES_TAG } from "@/features/certificates/queries";
import { PERSONAL_INFO_TAG } from "@/features/profile/queries";
import {
  PROJECT_CATEGORY_LABELS,
  type ProjectCategory,
} from "@/features/projects/constants";
import { PROJECTS_TAG } from "@/features/projects/queries";
import { RESUMES_TAG } from "@/features/resumes/queries";
import { richTextToPlainText } from "@/lib/rich-text";

const MAX_ABOUT_CHARS = 1500;
const MAX_PROJECT_DESC_CHARS = 400;
const MAX_EXPERIENCE_DESC_CHARS = 350;
const MAX_CERT_DESC_CHARS = 200;
const MAX_PROJECTS_IN_PROMPT = 40;
const MAX_CERTS_IN_PROMPT = 40;
const MAX_TOP_VOICES_IN_PROMPT = 6;

export interface KnowledgeProfile {
  name: string;
  industryRole: string;
  city: string;
  province: string;
  country: string;
  linkedinLink: string;
  portfolioLink: string;
  githubLink: string;
  facebookLink: string;
  instagramLink: string;
  xLink: string;
  about: string;
  skills: SkillsType[];
  experiences: ExperiencesType[];
  services: string[];
  topVoices: TopVoicesType[];
}

export interface KnowledgeProject {
  id: string;
  title: string;
  description: string | null;
  githubLink: string | null;
  liveLink: string | null;
  techStacks: string[] | null;
  category: string | null;
  featured: boolean;
}

export interface KnowledgeCertificate {
  title: string;
  description: string | null;
  acquiredDate: Date | null;
}

export interface KnowledgeResume {
  title: string;
  slug: string;
  isDefault: boolean;
}

export interface PortfolioKnowledgeSource {
  profile: KnowledgeProfile | null;
  projects: KnowledgeProject[];
  certificates: KnowledgeCertificate[];
  resumes: KnowledgeResume[];
}

function cleanPlain(
  value: string | null | undefined,
  maxChars?: number,
): string {
  if (!value) return "";
  const plain = richTextToPlainText(value).replace(/\s+/g, " ").trim();
  if (!plain) return "";
  if (!maxChars || plain.length <= maxChars) return plain;
  return `${plain.slice(0, maxChars - 1).trimEnd()}…`;
}

function formatUtcMonth(date: Date | null | undefined): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 7);
}

function formatCategoryLabel(category: string | null): string | null {
  if (!category) return null;
  if (category in PROJECT_CATEGORY_LABELS) {
    return PROJECT_CATEGORY_LABELS[category as ProjectCategory];
  }
  return category.trim() || null;
}

function formatProfileSection(profile: KnowledgeProfile): string[] {
  const lines: string[] = ["## Profile"];
  lines.push(`- Name: ${profile.name.trim()}`);
  if (profile.industryRole.trim()) {
    lines.push(`- Role: ${profile.industryRole.trim()}`);
  }
  const location = [profile.city, profile.province, profile.country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  if (location) {
    lines.push(`- Location: ${location}`);
  }

  const links = [
    ["Portfolio", profile.portfolioLink],
    ["GitHub", profile.githubLink],
    ["LinkedIn", profile.linkedinLink],
    ["X", profile.xLink],
    ["Facebook", profile.facebookLink],
    ["Instagram", profile.instagramLink],
  ]
    .map(([label, href]) => [label, href.trim()] as const)
    .filter(([, href]) => Boolean(href))
    .map(([label, href]) => `${label}: ${href}`);
  if (links.length > 0) {
    lines.push(`- Public Links: ${links.join(" | ")}`);
  }

  const about = cleanPlain(profile.about, MAX_ABOUT_CHARS);
  if (about) {
    lines.push(`- About: ${about}`);
  }
  const services = profile.services.map((s) => s.trim()).filter(Boolean);
  if (services.length > 0) {
    lines.push(`- Services: ${services.join(", ")}`);
  }
  return lines;
}

function formatSkillsSection(skills: SkillsType[]): string[] {
  if (skills.length === 0) return [];
  const lines = ["## Skills"];
  for (const group of skills) {
    const title = group.title.trim();
    const items = (group.items ?? []).map((i) => i.trim()).filter(Boolean);
    const desc = cleanPlain(group.description, 200);
    if (!title && items.length === 0) continue;
    const parts = [title || "General"];
    if (items.length > 0) parts.push(items.join(", "));
    if (desc) parts.push(`(${desc})`);
    lines.push(`- ${parts.join(": ")}`);
  }
  return lines.length > 1 ? lines : [];
}

function formatExperiencesSection(experiences: ExperiencesType[]): string[] {
  if (experiences.length === 0) return [];
  const lines = ["## Experience & Education"];
  for (const exp of experiences) {
    const title = exp.title.trim();
    if (!title) continue;
    const company = exp.company?.trim();
    const header = company ? `${title} at ${company}` : title;
    const from = exp.dateFrom.trim();
    const to = exp.dateTo.trim() || (from ? "Present" : "");
    const period = from ? `${from} to ${to}` : "";
    const meta = [period ? `[${period}]` : ""].filter(Boolean).join(" ");
    const desc = cleanPlain(exp.description, MAX_EXPERIENCE_DESC_CHARS);
    const skills = (exp.skills ?? []).map((s) => s.trim()).filter(Boolean);
    const details = [
      desc,
      skills.length > 0 ? `Skills: ${skills.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    lines.push(
      `- ${header}${meta ? ` ${meta}` : ""}${details ? ` — ${details}` : ""}`,
    );
  }
  return lines.length > 1 ? lines : [];
}

function formatTestimonialsSection(topVoices: TopVoicesType[]): string[] {
  if (topVoices.length === 0) return [];
  const lines = ["## Testimonials (Top Voices)"];
  for (const voice of topVoices.slice(0, MAX_TOP_VOICES_IN_PROMPT)) {
    const name = voice.name.trim();
    const comment = cleanPlain(voice.comment, 220);
    if (!name || !comment) continue;
    const company = voice.company.trim();
    lines.push(`- ${name}${company ? ` (${company})` : ""}: "${comment}"`);
  }
  return lines.length > 1 ? lines : [];
}

function formatProjectsSection(projects: KnowledgeProject[]): string[] {
  if (projects.length === 0) return [];
  const lines = [`## Projects (${projects.length} total)`];
  for (const project of projects.slice(0, MAX_PROJECTS_IN_PROMPT)) {
    const title = project.title.trim();
    if (!title) continue;
    const tags: string[] = [];
    if (project.featured) tags.push("Featured");
    const category = formatCategoryLabel(project.category);
    if (category) tags.push(category);

    const tech = (project.techStacks ?? [])
      .map((t) => t.trim())
      .filter(Boolean);
    const desc = cleanPlain(project.description, MAX_PROJECT_DESC_CHARS);
    const links = [
      project.liveLink?.trim() ? `Live: ${project.liveLink.trim()}` : "",
      project.githubLink?.trim() ? `GitHub: ${project.githubLink.trim()}` : "",
      `Page: /projects/${project.id}`,
    ].filter(Boolean);

    const parts = [
      `${title}${tags.length > 0 ? ` [${tags.join(", ")}]` : ""}`,
      desc,
      tech.length > 0 ? `Tech: ${tech.join(", ")}` : "",
      links.join(" | "),
    ].filter(Boolean);
    lines.push(`- ${parts.join(" — ")}`);
  }
  return lines;
}

function formatCertificatesSection(
  certificates: KnowledgeCertificate[],
): string[] {
  if (certificates.length === 0) return [];
  const lines = [`## Certificates (${certificates.length} total)`];
  for (const cert of certificates.slice(0, MAX_CERTS_IN_PROMPT)) {
    const title = cert.title.trim();
    if (!title) continue;
    const date = formatUtcMonth(cert.acquiredDate);
    const desc = cleanPlain(cert.description, MAX_CERT_DESC_CHARS);
    lines.push(
      `- ${title}${date ? ` (${date})` : ""}${desc ? ` — ${desc}` : ""}`,
    );
  }
  return lines;
}

function formatResumesSection(resumes: KnowledgeResume[]): string[] {
  if (resumes.length === 0) return [];
  const lines = ["## Resumes"];
  for (const resume of resumes) {
    const title = resume.title.trim();
    const slug = resume.slug.trim();
    if (!title || !slug) continue;
    lines.push(
      `- ${title}: /resume/${slug}${resume.isDefault ? " [Default]" : ""}`,
    );
  }
  return lines.length > 1 ? lines : [];
}

/**
 * Formats public portfolio tables into a compact, deterministic plain-text
 * knowledge summary for the chatbot system prompt. Never includes private
 * visitor data, emails, phone numbers, or admin records.
 */
export function buildPortfolioKnowledge(
  source: PortfolioKnowledgeSource,
): string {
  const sections: string[][] = [];

  if (source.profile) {
    sections.push(formatProfileSection(source.profile));
    sections.push(formatSkillsSection(source.profile.skills ?? []));
    sections.push(formatExperiencesSection(source.profile.experiences ?? []));
    sections.push(formatTestimonialsSection(source.profile.topVoices ?? []));
  }

  sections.push(formatProjectsSection(source.projects));
  sections.push(formatCertificatesSection(source.certificates));
  sections.push(formatResumesSection(source.resumes));
  sections.push([
    "## Portfolio Site Pages",
    "- Home & Project Feed: / (visitors can sign in to react, comment, and share)",
    "- Profile, About, Skills & Services: /profile",
    "- Experience & Education Timeline: /experiences",
    "- All Projects & Analytics: /projects",
    "- All Certificates & Analytics: /certificates",
    "- Contact Form & AI Voice Assistant: /contact",
    "- Privacy Policy: /privacy",
  ]);

  return sections
    .filter((block) => block.length > 0)
    .map((block) => block.join("\n"))
    .join("\n\n");
}

/**
 * Uncached DB read for the portfolio knowledge summary. Selects strictly public
 * columns (omitting emails, phone numbers, images, users, inquiries, concerns).
 */
export async function queryPortfolioKnowledge(): Promise<string> {
  const [[profile], projects, certificates, resumes] = await Promise.all([
    db
      .select({
        name: PersonalInfo.name,
        industryRole: PersonalInfo.industryRole,
        city: PersonalInfo.city,
        province: PersonalInfo.province,
        country: PersonalInfo.country,
        linkedinLink: PersonalInfo.linkedinLink,
        portfolioLink: PersonalInfo.portfolioLink,
        githubLink: PersonalInfo.githubLink,
        facebookLink: PersonalInfo.facebookLink,
        instagramLink: PersonalInfo.instagramLink,
        xLink: PersonalInfo.xLink,
        about: PersonalInfo.about,
        skills: PersonalInfo.skills,
        experiences: PersonalInfo.experiences,
        services: PersonalInfo.services,
        topVoices: PersonalInfo.topVoices,
      })
      .from(PersonalInfo)
      .limit(1),
    db
      .select({
        id: Projects.id,
        title: Projects.title,
        description: Projects.description,
        githubLink: Projects.githubLink,
        liveLink: Projects.liveLink,
        techStacks: Projects.techStacks,
        category: Projects.category,
        featured: Projects.featured,
      })
      .from(Projects)
      .orderBy(
        desc(Projects.featured),
        desc(Projects.createdAt),
        desc(Projects.id),
      ),
    db
      .select({
        title: Certificates.title,
        description: Certificates.description,
        acquiredDate: Certificates.acquiredDate,
      })
      .from(Certificates)
      .orderBy(
        desc(
          sql`coalesce(${Certificates.acquiredDate}, ${Certificates.createdAt})`,
        ),
        desc(Certificates.id),
      ),
    db
      .select({
        title: Resumes.title,
        slug: Resumes.slug,
        isDefault: Resumes.isDefault,
      })
      .from(Resumes)
      .orderBy(
        asc(Resumes.sortOrder),
        asc(Resumes.createdAt),
        asc(Resumes.slug),
      ),
  ]);

  return buildPortfolioKnowledge({
    profile: profile ?? null,
    projects,
    certificates,
    resumes,
  });
}

/**
 * Cached portfolio knowledge summary shared across chatbot requests and
 * invalidated automatically when profile, projects, certificates, or resumes change.
 */
export async function getPortfolioKnowledge(): Promise<string> {
  "use cache";
  cacheTag(PERSONAL_INFO_TAG, PROJECTS_TAG, CERTIFICATES_TAG, RESUMES_TAG);
  cacheLife("hours");
  return queryPortfolioKnowledge();
}
