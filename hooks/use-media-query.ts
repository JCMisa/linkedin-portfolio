"use client";

import { useEffect, useState } from "react";

/**
 * Subscribes to a CSS media query on the client, returning `defaultValue`
 * during SSR and hydration so static shells never mismatch.
 */
export function useMediaQuery(query: string, defaultValue = false): boolean {
  const [matches, setMatches] = useState(defaultValue);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}
