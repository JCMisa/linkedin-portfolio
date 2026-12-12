import { AuthFrame } from "@/features/auth/components/AuthFrame";

export default function SignInLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AuthFrame variant="sign-in">{children}</AuthFrame>;
}
