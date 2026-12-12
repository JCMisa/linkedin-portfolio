"use client";

import { useEffect, useRef } from "react";

/**
 * Fires a one-shot impression beacon when a project page mounts without
 * blocking the prerendered static shell.
 */
export function ProjectViewBeacon({ projectId }: { projectId: string }) {
  const sentForRef = useRef<string | null>(null);

  useEffect(() => {
    if (sentForRef.current === projectId) return;
    sentForRef.current = projectId;
    void fetch(`/api/projects/${projectId}/view`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }, [projectId]);

  return null;
}
