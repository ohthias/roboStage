"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ToolToggle, toolButton } from "@/components/kit";
import { NewTabNote } from "@/components/kit/TextLink";
import { describeTool } from "@/features/stagebook/shell/tour/tool-descriptions";
import { navGroups, type NavContext, type NavItem } from "@/features/stagebook/shell/nav-model";
import { setBenchHooks } from "../actions";
import { MAX_HOOKS, type ToolKey } from "../lib/profile";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Todas as ferramentas da conta, com o que cada uma faz e o interruptor "na barra". */
export function ToolList({ context, own }: { context: NavContext & { hooks: ToolKey[] }; /** A pessoa montou a própria barra. */ own: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [, start] = useTransition();
  const [hooks, setHooks] = useOptimistic<ToolKey[]>(context.hooks);
  const groups = navGroups(context);
  // Só conta o que a pessoa vê: ferramenta que a conta não usa não ocupa lugar.
  const seen = new Set(groups.flatMap((g) => g.items.map((i) => i.key)));
  const shown = hooks.filter((k) => seen.has(k)).length;

  const save = (next: ToolKey[] | null) =>
    start(async () => {
      if (next) setHooks(next);
      const result = await setBenchHooks(next);
      if (!result.ok) addToast(result.error, "error");
      else router.refresh();
    });
  const toggle = (key: ToolKey, on: boolean) => {
    if (on && shown >= MAX_HOOKS) return void addToast(`Cabem ${MAX_HOOKS} ferramentas na barra. Tire uma para colocar outra.`, "warning");
    const kept = hooks.filter((k) => seen.has(k) && k !== key);
    save(on ? [...kept, key] : kept);
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-base-300 py-3 text-sm">
        <p>
          <strong>{shown}</strong> de {MAX_HOOKS} lugares da barra estão ocupados.
        </p>
        {own && (
          <button type="button" className={toolButton()} onClick={() => save(null)}>
            Voltar às do meu perfil
          </button>
        )}
      </div>
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`grupo-${group.id}`} className="grid gap-x-10 gap-y-3 lg:grid-cols-[12rem_minmax(0,1fr)]">
          <h2 id={`grupo-${group.id}`} className="text-lg font-black leading-snug tracking-tight">
            {group.label}
          </h2>
          <ul className="divide-y divide-base-300 border-y border-base-300">
            {group.items.map((item) => (
              <li key={item.href} className="flex items-start gap-4 py-3.5">
                <item.Icon className="mt-0.5 size-5 shrink-0 text-base-content/70" strokeWidth={1.8} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <ToolLink item={item} />
                  <p className="mt-0.5 max-w-prose text-sm leading-relaxed text-base-content/75">{sentence(describeTool(item) ?? "")}</p>
                </div>
                {item.key && (
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 py-1 text-[13px]">
                    <span className="max-sm:sr-only">Na barra</span>
                    <ToolToggle size="sm" checked={hooks.includes(item.key)} onChange={(e) => toggle(item.key!, e.target.checked)} aria-label={`${item.label} na barra`} />
                  </label>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ToolLink({ item }: { item: NavItem }) {
  const cls = "inline-flex items-center gap-1.5 text-base font-bold hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
  return item.external ? (
    <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {item.label} <ExternalLink className="size-3.5" aria-hidden="true" />
      <NewTabNote />
    </a>
  ) : (
    <Link href={item.href} className={cls}>
      {item.label}
    </Link>
  );
}
