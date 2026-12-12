"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";

export type RouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

/**
 * What every error.tsx shows. Sections have their own error.tsx so the error
 * stays inside their layout, under the navbar.
 */
export function RouteError({
  error,
  reset,
  as: Frame = "main",
}: RouteErrorProps & {
  /** "div" where the section's layout already renders <main>. */
  as?: "main" | "div";
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Frame
      id={Frame === "main" ? "main-content" : undefined}
      className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 pt-14"
    >
      <div className="w-full max-w-md rounded-lg bg-card">
        <EmptyState
          titleAs="h1"
          icon={TriangleAlertIcon}
          title="Something went wrong"
          description={
            <>
              This page didn&apos;t load properly. Try again, or head back to
              the feed.
              {error.digest && (
                <span className="mt-2 block text-xs">
                  Error ID: {error.digest}
                </span>
              )}
            </>
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={reset}>Try again</Button>
              <Button variant="outline" asChild>
                <Link href="/">Go to feed</Link>
              </Button>
            </div>
          }
        />
      </div>
    </Frame>
  );
}
