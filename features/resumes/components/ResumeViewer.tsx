"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Skeleton } from "@/components/ui/skeleton";

// PDFium (WebAssembly) and the viewer UI load only on this page, in the
// browser; they never touch the server render or other pages' bundles.
const PDFViewer = dynamic(
  () => import("@embedpdf/react-pdf-viewer").then((m) => m.PDFViewer),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

/** Read-only PDF viewer (zoom, pages, search, print) following the site theme. */
export function ResumeViewer({ src }: { src: string }) {
  const { resolvedTheme } = useTheme();
  return (
    <PDFViewer
      // Re-mount on theme change so the viewer picks it up
      key={resolvedTheme ?? "system"}
      className="size-full"
      config={{
        src,
        tabBar: "never",
        theme: { preference: resolvedTheme === "dark" ? "dark" : "light" },
        // A resume is read, not edited
        disabledCategories: [
          "annotation",
          "redaction",
          "history",
          "tools",
          "insert",
          "form",
          "shape",
          "stamp",
          "security",
          "document-open",
        ],
      }}
    />
  );
}
