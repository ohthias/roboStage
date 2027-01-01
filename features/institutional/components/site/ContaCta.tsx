"use client";

import { useAuth } from "@clerk/nextjs";
import { LayoutDashboard, UserPlus } from "lucide-react";
import { ButtonLink, type ButtonTone } from "@robostage/stageui/core/Button";

/** A ação principal do site: criar conta ou, para quem já entrou, abrir o painel. */
export function ContaCta({ tone = "accent", label = "Criar conta grátis", href = "/dashboard", openLabel = "Abrir meu painel", size = "lg" }: { tone?: ButtonTone; label?: string; href?: string; openLabel?: string; size?: "md" | "lg" }) {
  const { isSignedIn } = useAuth();
  return isSignedIn ? (
    <ButtonLink href={href} tone={tone} size={size} iconLeft={<LayoutDashboard size={19} aria-hidden />}>
      {openLabel}
    </ButtonLink>
  ) : (
    <ButtonLink href="/sign-up" prefetch={false} tone={tone} size={size} iconLeft={<UserPlus size={19} aria-hidden />}>
      {label}
    </ButtonLink>
  );
}
