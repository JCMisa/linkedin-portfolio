import { SiteChrome } from "@/components/layout/SiteChrome";

export default function RoutesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteChrome />
      {children}
    </>
  );
}
