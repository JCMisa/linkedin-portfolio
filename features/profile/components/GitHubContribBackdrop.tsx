import { getGitHubContributions } from "../lib/github-contributions";
import { GitHubContribGrid } from "./GitHubContribGrid";

/**
 * Fetches cached GitHub contribution data (`"use cache"`) and renders the
 * full-card heatmap backdrop + interactive year switcher. Streams inside
 * `<Suspense fallback={null}>` and returns `null` if `GITHUB_TOKEN` is unset.
 */
export async function GitHubContribBackdrop({
  githubLink,
}: {
  githubLink?: string | null;
}) {
  const data = await getGitHubContributions(githubLink);
  if (!data) return null;
  return <GitHubContribGrid data={data} />;
}
