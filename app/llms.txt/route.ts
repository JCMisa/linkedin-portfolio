import { getCertificatesDashboardStats } from "@/features/certificates/queries";
import { getPersonalInfo } from "@/features/profile/queries";
import {
  getFeaturedProjects,
  getProjectsDashboardStats,
} from "@/features/projects/queries";
import { getResumes } from "@/features/resumes/queries";
import { buildLlmsTxt } from "@/lib/llms";

export async function GET() {
  const [personalInfo, featuredProjects, projectStats, certStats, resumes] =
    await Promise.all([
      getPersonalInfo(),
      getFeaturedProjects(10),
      getProjectsDashboardStats(),
      getCertificatesDashboardStats(),
      getResumes(),
    ]);

  const body = buildLlmsTxt({
    personalInfo,
    featuredProjects,
    resumes,
    totalProjects: projectStats.kpis.projects,
    totalCertificates: certStats.kpis.total,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
