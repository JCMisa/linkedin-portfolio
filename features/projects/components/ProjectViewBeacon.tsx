"use client";

import { useEffect, useRef } from "react";

const DEDUPE_MS = 60 * 60 * 1000;

function wasRecentlyViewed(projectId: string): boolean {
  try {
    const key = `project_view:${projectId}`;
    const raw = sessionStorage.getItem(key);
    const now = Date.now();
    if (raw && now - Number(raw) < DEDUPE_MS) return true;
    sessionStorage.setItem(key, String(now));
  } catch {
    // sessionStorage unavailable (private browsing / restricted context)
  }
  return false;
}

/**
 * Fires a one-shot impression beacon when a project page mounts without
 * blocking the prerendered static shell, deduped in sessionStorage for 1 hour.
 */
export function ProjectViewBeacon({ projectId }: { projectId: string }) {
  const sentForRef = useRef<string | null>(null);

  useEffect(() => {
    if (sentForRef.current === projectId) return;
    sentForRef.current = projectId;
    if (wasRecentlyViewed(projectId)) return;
    void fetch(`/api/projects/${projectId}/view`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }, [projectId]);

  return null;
}
