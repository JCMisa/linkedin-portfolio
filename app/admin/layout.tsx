import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import {
  AdminFrame,
  AdminFrameSkeleton,
} from "@/features/admin/components/AdminFrame";

// Owner-only (features/admin/guard.ts): never indexed, never in the sitemap
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-7xl px-4 pt-[calc(53px+1.5rem)] pb-20 md:px-6"
    >
      {/* The owner check reads the session, so the frame streams in */}
      <Suspense fallback={<AdminFrameSkeleton />}>
        <AdminFrame>{children}</AdminFrame>
      </Suspense>
    </main>
  );
}
