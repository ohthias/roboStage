import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { IconButton } from "@robostage/stageui";

/** Rodadas ou partidas guardadas no aparelho. */
export function SavedList({ title, empty, items, onRemove }: {
  title: string;
  empty: string;
  items: { id: string; content: ReactNode; removeLabel: string }[];
  onRemove: (id: string) => void;
}) {
  return (
    <section aria-label={title} className="stage-paper rounded-2xl border border-base-300 bg-base-100 p-5">
      <h2 className="text-lg font-black uppercase leading-tight tracking-tight">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm leading-6 text-base-content/70">{empty}</p>
      ) : (
        <ul className="mt-3 max-h-80 divide-y divide-dashed divide-base-300 overflow-y-auto [scrollbar-width:thin]">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 text-sm">{item.content}</div>
              <IconButton label={item.removeLabel} icon={<Trash2 />} variant="danger" onClick={() => onRemove(item.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
