import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { stageAuthAppearance } from "@/features/auth/clerk-appearance";

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: true },
};

export default function SignInPage() {
  return (
    <AuthShell mode="sign-in">
      <SignIn
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/dashboard"
        appearance={stageAuthAppearance}
      />
    </AuthShell>
  );
}
