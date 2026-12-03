import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthCardSkeleton } from "@/components/shared/AuthCardSkeleton";

export const metadata: Metadata = {
  title: "Join now",
  robots: { index: false, follow: false },
};

const SignupPage = () => {
  return (
    // Clerk reads the URL for its routing, so the form streams in
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignUp fallback={<AuthCardSkeleton />} />
    </Suspense>
  );
};

export default SignupPage;
