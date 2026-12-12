import { AuthFrame } from "@/features/auth/components/AuthFrame";

export default function SignUpLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AuthFrame variant="sign-up">{children}</AuthFrame>;
}
