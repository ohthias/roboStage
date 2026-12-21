import { ClerkProvider as BaseClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";

/**
 * Clerk já em pt-BR.
 * `cssLayerName`: o CSS do Clerk vai para a camada `clerk`, declarada no
 * globals.css antes de `components` e `utilities`. Assim as classes Tailwind
 * passadas em `appearance.elements` (ver features/auth/clerk-appearance.ts)
 * vencem o estilo padrão do Clerk.
 */
export function ClerkProvider({ children }: { children: React.ReactNode }) {
  return (
    <BaseClerkProvider localization={ptBR} appearance={{ cssLayerName: "clerk" }}>
      {children}
    </BaseClerkProvider>
  );
}
