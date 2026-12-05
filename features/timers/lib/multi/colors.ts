import type { MultiColor } from "./types";

/* Classes literais por cor (o Tailwind precisa achar o texto inteiro). Tokens do tema: claro e escuro. */

export const COLOR_META: Record<MultiColor, { label: string; dot: string; bar: string; ring: string; soft: string; text: string }> = {
  primary: { label: "Vermelho", dot: "bg-primary", bar: "bg-primary", ring: "ring-primary", soft: "bg-primary/10", text: "text-primary" },
  secondary: { label: "Azul", dot: "bg-secondary", bar: "bg-secondary", ring: "ring-secondary", soft: "bg-secondary/10", text: "text-secondary" },
  info: { label: "Celeste", dot: "bg-info", bar: "bg-info", ring: "ring-info", soft: "bg-info/10", text: "text-info" },
  success: { label: "Verde", dot: "bg-success", bar: "bg-success", ring: "ring-success", soft: "bg-success/10", text: "text-success" },
  accent: { label: "Amarelo", dot: "bg-accent", bar: "bg-accent", ring: "ring-accent", soft: "bg-accent/15", text: "text-base-content" },
  warning: { label: "Laranja", dot: "bg-warning", bar: "bg-warning", ring: "ring-warning", soft: "bg-warning/15", text: "text-base-content" },
  neutral: { label: "Areia", dot: "bg-neutral", bar: "bg-neutral", ring: "ring-neutral", soft: "bg-neutral/30", text: "text-base-content" },
};
