import type { ReactNode } from "react";
import { Database, HardDrive, Users } from "lucide-react";
import { cn } from "@/components/stage/lib";
import type { UserUsage } from "@/features/stagebook/lib/usage";
import { formatBytes } from "@/lib/format";
import { SettingsCard } from "./settings-card";

/**
 * Painel de uso: o que a conta tem e quanto ocupa. As barras mostram a fatia de
 * cada categoria no total de itens; o tamanho é uma estimativa do conteúdo
 * armazenado e não há cota rígida aplicada.
 */
export function UsagePanel({ usage }: { usage: UserUsage }) {
  const rows = usage.categories.map((c) => ({ ...c, items: c.personalCount + c.teamCount, bytes: c.personalBytes + c.teamBytes }));
  const maxItems = Math.max(1, ...rows.map((r) => r.items));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <UsageStat
          filled
          icon={<Database size={18} />}
          label="Itens criados"
          value={usage.totals.items.toLocaleString("pt-BR")}
          hint="em todas as ferramentas"
        />
        <UsageStat
          icon={<HardDrive size={18} />}
          label="Conteúdo armazenado"
          value={formatBytes(usage.totals.bytes)}
          hint={`${formatBytes(usage.totals.personalBytes)} pessoal · ${formatBytes(usage.totals.teamBytes)} em equipes`}
        />
        <UsageStat
          icon={<Users size={18} />}
          label="Equipes"
          value={usage.teams.member}
          hint={`${usage.teams.owner} como técnico`}
        />
      </div>

      <SettingsCard
        icon={Database}
        title="Consumo por categoria"
        description="“Equipes” conta o que você criou dentro de equipes — esse conteúdo pertence à equipe."
      >
        <ul className="divide-y divide-base-300">
          {rows.map((row) => (
            <li key={row.key} className="px-5 py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-sm font-medium">{row.label}</p>
                <p className="text-xs text-base-content/55">
                  <span className="font-semibold text-base-content">{row.items.toLocaleString("pt-BR")}</span>{" "}
                  {row.items === 1 ? "item" : "itens"} · {formatBytes(row.bytes)}
                </p>
              </div>
              <div
                role="meter"
                aria-valuemin={0}
                aria-valuemax={maxItems}
                aria-valuenow={row.items}
                aria-label={`${row.label}: ${row.items} itens`}
                className="mt-2 h-2 w-full overflow-hidden rounded-tl-sm rounded-br-sm bg-base-200"
              >
                <div className="stage-noise h-full bg-primary" style={{ width: `${(row.items / maxItems) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] text-base-content/45">
                {row.personalCount.toLocaleString("pt-BR")} pessoais · {row.teamCount.toLocaleString("pt-BR")} em equipes
              </p>
            </li>
          ))}
        </ul>
      </SettingsCard>

      <p className="text-xs text-base-content/45">
        O tamanho é uma estimativa do conteúdo (páginas, quadros, testes e textos); não inclui índices nem o espaço
        interno do banco. Não há limite aplicado à sua conta.
      </p>
    </div>
  );
}

/** Número de resumo no padrão do HeaderStat da Stage UI (o primeiro vai cheio). */
function UsageStat({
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
