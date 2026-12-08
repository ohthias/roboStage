import type { ReactNode } from "react";
import { InlineAlert, Segmented as KitSegmented } from "@/components/stage/tool/Tool";

/** Um passo numerado do formulário. */
export function Step({
  n,
  title,
  hint,
  done,
  last,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  done?: boolean;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className="relative grid grid-cols-[2rem_1fr] gap-x-4 pb-10 last:pb-0 motion-safe:animate-rise"
      style={{ animationDelay: `${(n - 1) * 60}ms` }}
    >
      {/* linha que liga os passos */}
      {!last && (
        <span
          aria-hidden
          className="absolute bottom-1 left-4 top-9 w-px bg-base-300"
        />
      )}
      <span
        className={`relative z-10 flex size-8 items-center justify-center rounded-tl-lg rounded-br-lg font-mono text-xs font-bold transition-colors duration-[var(--duration-base)] ease-[var(--ease-out)] ${
          done
            ? "bg-primary text-primary-content"
            : "border border-base-300 bg-base-100 text-base-content/60"
        }`}
      >
        {String(n).padStart(2, "0")}
      </span>
      <div className="min-w-0">
        <h2 className="pt-1 text-base font-semibold leading-6">{title}</h2>
        {hint && (
          <p className="mt-0.5 text-sm text-base-content/55">{hint}</p>
        )}
        <div className="mt-4">{children}</div>
      </div>
    </li>
  );
}

/** Rótulo pequeno de campo. */
export function FieldLabel({
  children,
  htmlFor,
  aside,
}: {
  children: ReactNode;
  htmlFor?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-base-content/80"
      >
        {children}
      </label>
      {aside}
    </div>
  );
}

/** Contador que só aparece perto do limite. */
export function CharCount({ value, max }: { value: string; max: number }) {
  if (value.length < max * 0.8) return null;
  return (
    <span
      className={`font-mono text-xs ${
        value.length >= max ? "text-error" : "text-warning"
      }`}
    >
      {value.length}/{max}
    </span>
  );
}

/** Controle segmentado (kit ferramenta da Stage UI), com a API antiga do formulário. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <KitSegmented<T>
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((o) => ({ value: o.value, label: o.label }))}
      className="max-w-full flex-wrap"
    />
  );
}

/** Caixa de opção marcável (checkbox em forma de pílula). */
export function CheckChip({
  checked,
  onChange,
  children,
  mono,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-2.5 rounded-tl-lg rounded-br-lg border px-3 py-2.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
        checked
          ? "border-primary/50 bg-primary/5"
          : "border-base-300 hover:border-base-content/25"
      }`}
    >
      <input
        type="checkbox"
        className="checkbox checkbox-primary checkbox-xs"
        checked={checked}
        onChange={onChange}
      />
      <span className={mono ? "font-mono text-xs uppercase" : ""}>
        {children}
      </span>
    </label>
  );
}

/** Aviso do formulário — InlineAlert do kit (neutro vira informativo). */
export function Note({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "info" | "warning" | "error";
  children: ReactNode;
}) {
  return <InlineAlert type={tone === "neutral" ? "info" : tone}>{children}</InlineAlert>;
}
