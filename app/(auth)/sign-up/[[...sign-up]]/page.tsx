import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { stageAuthAppearance } from "@/features/auth/clerk-appearance";

export const metadata: Metadata = {
  title: "Criar conta",
  robots: { index: false, follow: true },
};

export default function SignUpPage() {
  return (
    <AuthShell mode="sign-up">
      <SignUp
        signInUrl="/sign-in"
        fallbackRedirectUrl="/dashboard"
        appearance={stageAuthAppearance}
      />
    </AuthShell>
  );
}
