"use client";

import { useAuth } from "@clerk/nextjs";
import { LayoutDashboard, UserPlus } from "lucide-react";
import { ButtonLink } from "@robostage/stageui/core/Button";

/**
 * Quem já entrou vê o painel; os demais, criar conta ou entrar. Até o Clerk
 * responder, vale o caso sem login: o HTML já sai com os links, sem buraco.
 */
export function FooterAccount() {
  const { isSignedIn } = useAuth();
  return (
    <div className="flex flex-wrap gap-2">
      {isSignedIn ? (
        <ButtonLink href="/dashboard" size="sm" iconLeft={<LayoutDashboard size={15} aria-hidden />}>
          Abrir meu painel
        </ButtonLink>
      ) : (
        <>
          <ButtonLink href="/sign-up" tone="outline" size="sm" iconLeft={<UserPlus size={15} aria-hidden />}>
            Criar conta grátis
          </ButtonLink>
          <ButtonLink href="/sign-in" tone="ghost" shape="rounded" size="sm">
            Entrar
          </ButtonLink>
        </>
      )}
    </div>
  );
}
