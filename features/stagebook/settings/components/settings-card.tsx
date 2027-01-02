import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@robostage/stageui/lib";
import { ToolToggle } from "@/components/kit";

/**
 * Vocabulário visual das configurações, na Stage UI.
 *
 * - `SettingsGroup`: caixa de canto recortado com título black e linhas separadas por traço.
 * - `FieldRow`: rótulo e explicação à esquerda, controles à direita (empilha no celular).
 * - `SettingsCard` / `SettingRow`: caixa com ícone, para listas e painéis (Uso, Dados).
 *
 * Os campos daisyUI escritos dentro das seções (`.btn`, `.input`, `.fieldset`)
 * ganham a densidade do kit ferramenta pela ponte `.stage-form-bridge`
 * (aplicada pela página de configurações).
 */

const box = "overflow-hidden rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border bg-base-100";

export function SettingsGroup({
  title,
  description,
  action,
  tone = "default",
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  const danger = tone === "danger";
  return (
    <section className={cn(box, "scroll-mt-24", danger ? "border-error/40" : "border-base-300")}>
      <header
        className={cn(
          "flex flex-wrap items-end justify-between gap-3 border-b px-5 py-4",
          danger ? "border-error/25 bg-error/5" : "border-base-300 bg-base-200/30",
        )}
      >
        <div className="min-w-0">
          <h2 className={cn("text-lg font-black leading-tight tracking-tight", danger && "text-error")}>{title}</h2>
          {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-base-content/60">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className="divide-y divide-base-300 px-5">{children}</div>
    </section>
  );
}

export function FieldRow({
  title,
  description,
  badge,
  children,
}: {
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-x-10 gap-y-3 py-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
          {title}
          {badge}
        </p>
        {description && <div className="mt-1 text-[13px] leading-6 text-base-content/55">{description}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Interruptor com rótulo curto ao lado (como “Push / E-mail” no modelo). */
export function ToggleField({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-md border border-base-300 px-3 py-2.5 transition-colors hover:border-base-content/25",
        checked && "border-primary/40 bg-primary/[0.04]",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <ToolToggle
        size="sm" className="mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-5 text-base-content/50">{hint}</span>}
      </span>
    </label>
  );
}

export function SettingsCard({
  icon: Icon,
  title,
  description,
  tone = "default",
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  const danger = tone === "danger";
  return (
    <section className={cn(box, danger ? "border-error/40" : "border-base-300")}>
      <div
        className={cn(
          "flex items-center gap-3 border-b px-5 py-4",
          danger ? "border-error/25 bg-error/5" : "border-base-300 bg-base-200/30",
        )}
      >
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm",
            danger ? "bg-error text-error-content" : "stage-noise bg-primary text-primary-content",
          )}
        >
          <Icon size={16} />
        </span>
        <div className="min-w-0">
          <h2 className={cn("text-base font-black leading-tight tracking-tight", danger && "text-error")}>{title}</h2>
          <p className="mt-0.5 text-xs leading-5 text-base-content/55">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** Linha "título + descrição à esquerda, controle à direita" dentro de um `SettingsCard`. */
export function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-bold">{title}</p>
        <p className="mt-0.5 max-w-xl text-xs leading-5 text-base-content/55">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Título da aba aberta: kicker numerado, título black e uma linha de contexto. */
export function SettingsIntro({
  index,
  group,
  title,
  description,
}: {
  index: number;
  group: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <span className="stage-noise stage-shadow grid size-11 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary font-mono text-sm font-black text-primary-content">
        {String(index).padStart(2, "0")}
      </span>
      <div className="min-w-0">
        <p className="stage-kicker text-base-content/45">/ {group}</p>
        <h2 className="mt-1 text-2xl font-black leading-tight tracking-tight">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-base-content/60">{description}</p>
      </div>
    </div>
  );
}

/** Número de resumo no padrão do HeaderStat da Stage UI (o primeiro vai cheio). */
export function SettingsStat({
  icon,
  label,
  value,
  hint,
  filled,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint: string;
  filled?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-tl-2xl rounded-br-2xl border px-5 py-4",
        filled ? "stage-noise stage-shadow border-transparent bg-primary text-primary-content" : "border-base-300 bg-base-100",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="stage-label opacity-70">{label}</p>
        <span className={filled ? "opacity-80" : "text-primary"}>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-black leading-none tracking-tight">{value}</p>
      <p className={cn("mt-1.5 text-xs", filled ? "opacity-75" : "text-base-content/55")}>{hint}</p>
    </div>
  );
}
