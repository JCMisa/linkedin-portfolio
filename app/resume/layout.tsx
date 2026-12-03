import { SiteChrome } from "@/components/layout/SiteChrome";

export default function ResumeLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteChrome />
      {children}
    </>
  );
}
