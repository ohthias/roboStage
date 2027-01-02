import type { ComponentProps } from "react";
import type { SignIn } from "@clerk/nextjs";

type Appearance = NonNullable<ComponentProps<typeof SignIn>["appearance"]>;

/* ------------------------------------------------------------------ */
/*  Aparência Stage UI para o <SignIn /> e o <SignUp /> do Clerk.      */
/*                                                                     */
/*  - As cores vêm das variáveis do tema (stage.css), então o claro e  */
/*    o escuro trocam sozinhos, sem reler o tema no JS.                */
/*  - As classes Tailwind só vencem o CSS do Clerk porque o provider   */
/*    usa `cssLayerName: "clerk"` e o globals.css declara a camada     */
/*    antes de `components` e `utilities`.                             */
/* ------------------------------------------------------------------ */

export const stageAuthAppearance: Appearance = {
  variables: {
    colorPrimary: "var(--color-primary)",
    colorPrimaryForeground: "var(--color-primary-content)",
    colorBackground: "var(--color-base-100)",
    colorForeground: "var(--color-base-content)",
    colorMutedForeground: "color-mix(in oklab, var(--color-base-content) 60%, transparent)",
    colorMuted: "var(--color-base-200)",
    colorInput: "var(--color-base-100)",
    colorInputForeground: "var(--color-base-content)",
    colorNeutral: "var(--color-base-content)",
    colorDanger: "var(--color-error)",
    colorSuccess: "var(--color-success)",
    colorWarning: "var(--color-warning)",
    colorRing: "var(--color-primary)",
    fontFamily: "var(--font-sans)",
    borderRadius: "0.625rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    // Cartão da marca: borda de tinta, canto recortado e sombra dura de 8px.
    cardBox:
      "w-full max-w-[27rem] overflow-hidden stage-corner-lg border-2 border-base-content bg-base-100 stage-shadow-lg",
    card: "bg-base-100 shadow-none rounded-none border-0",

    header: "gap-1.5",
    headerTitle: "stage-display text-[1.65rem] text-base-content",
    headerSubtitle: "text-sm text-base-content/60",

    socialButtonsBlockButton:
      "rounded-lg border border-base-300 bg-base-100 shadow-none transition-colors hover:bg-base-200 hover:border-base-content/30",
    socialButtonsBlockButtonText: "font-semibold text-base-content",
    socialButtonsIconButton:
      "rounded-lg border border-base-300 bg-base-100 shadow-none transition-colors hover:bg-base-200",

    dividerLine: "bg-base-300",
    dividerText: "stage-kicker text-[10px] text-base-content/45",

    formFieldLabel: "text-sm font-semibold text-base-content",
    formFieldHintText: "text-base-content/50",
    formFieldInput:
      "rounded-lg border border-base-300 bg-base-100 text-base-content shadow-none transition-colors placeholder:text-base-content/35 hover:border-base-content/30 focus:border-primary focus:ring-2 focus:ring-primary/20",
    formFieldAction: "font-semibold text-primary hover:text-primary",
    formFieldInputShowPasswordButton: "text-base-content/50 hover:text-base-content",
    formFieldErrorText: "text-error",
    formFieldSuccessText: "text-success",

    // Botão principal = CTA da home: canto recortado, contorno e sombra dura.
    formButtonPrimary:
      "stage-corner border-2 border-base-content bg-primary text-primary-content text-sm font-bold normal-case tracking-normal stage-shadow-sm transition-transform after:hidden hover:bg-primary hover:-translate-x-px hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-x-[2px] active:translate-y-[2px]",
    formButtonReset: "font-semibold text-base-content/70 hover:bg-base-200 hover:text-base-content",

    otpCodeFieldInput:
      "rounded-lg border border-base-300 bg-base-100 text-base-content shadow-none focus:border-primary focus:ring-2 focus:ring-primary/20",
    identityPreview: "rounded-lg border border-base-300 bg-base-200 shadow-none",
    identityPreviewText: "text-base-content",
    identityPreviewEditButton: "text-primary hover:text-primary",
    alternativeMethodsBlockButton:
      "rounded-lg border border-base-300 bg-base-100 shadow-none hover:bg-base-200",
    backLink: "font-semibold text-base-content/70 hover:text-base-content",

    alert: "rounded-lg border border-error/30 bg-error/10 shadow-none",
    alertText: "text-base-content",

    footer: "bg-none bg-base-200 border-t border-base-300",
    footerActionText: "text-base-content/60",
    footerActionLink: "font-bold text-primary hover:text-primary hover:underline underline-offset-4",
  },
};
