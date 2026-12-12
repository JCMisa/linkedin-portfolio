import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthCardSkeleton } from "@/components/shared/AuthCardSkeleton";
import { authAppearance } from "@/lib/clerk-appearance";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Sign in",
    description:
      "Sign in to react to projects, comment and ask JCM AI about John Carlo Misa.",
    path: "/sign-in",
  }),
  robots: { index: false, follow: false },
};

const SigninPage = () => {
  return (
    // Clerk reads the URL for its routing, so the form streams in
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignIn
        appearance={authAppearance}
        fallbackRedirectUrl="/"
        fallback={<AuthCardSkeleton />}
      />
    </Suspense>
  );
};

export default SigninPage;
