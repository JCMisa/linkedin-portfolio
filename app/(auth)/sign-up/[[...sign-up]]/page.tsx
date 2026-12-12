import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthCardSkeleton } from "@/components/shared/AuthCardSkeleton";
import { authAppearance } from "@/lib/clerk-appearance";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Join now",
    description:
      "Create a free account to react to projects, comment and ask JCM AI about John Carlo Misa.",
    path: "/sign-up",
  }),
  robots: { index: false, follow: false },
};

const SignupPage = () => {
  return (
    // Clerk reads the URL for its routing, so the form streams in
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignUp
        appearance={authAppearance}
        fallbackRedirectUrl="/"
        fallback={<AuthCardSkeleton />}
      />
    </Suspense>
  );
};

export default SignupPage;
