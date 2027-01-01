import Link from "next/link";
import { cn } from "@robostage/stageui/lib";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import type { LabelItem } from "@/features/stagebook/lib/label-items.server";
import { LABELABLE_KINDS, LABELABLE_LABELS } from "@/features/stagebook/types/labels";

/** Tudo o que leva a tag ou a meta, por ferramenta. */
export function LabelItems({ items, empty }: { items: LabelItem[]; empty: string }) {
  const groups = LABELABLE_KINDS.map((tool) => ({ tool, list: items.filter((i) => i.tool === tool) })).filter((g) => g.list.length);
  if (!groups.length) return <p className="border-y border-base-300 py-8 text-sm text-base-content/80">{empty}</p>;
  return (
    <div className="grid gap-x-10 gap-y-7 lg:grid-cols-2">
      {groups.map(({ tool, list }) => (
        <section key={tool} aria-labelledby={`itens-${tool}`}>
          <h2 id={`itens-${tool}`} className="text-lg font-black tracking-tight">
            {LABELABLE_LABELS[tool]} <span className="text-sm font-normal tabular-nums tracking-normal text-base-content/80">{list.length}</span>
          </h2>
          <ul className="mt-2 divide-y divide-base-300 border-y border-base-300">
            {list.map((i) => (
              <li key={`${i.kind}:${i.id}`}>
                <Link href={i.href} className="flex items-center gap-3 py-2.5 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                  <ResourceIcon kind={i.kind} emoji={i.icon} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm font-medium", i.done && "line-through")}>{i.title}</span>
                    {(i.context || i.done) && <span className="block truncate text-[13px] text-base-content/80">{[i.done && "Concluída", i.context].filter(Boolean).join(", ")}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
