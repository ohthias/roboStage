import { STAGES } from "@/features/institutional/lib/every-stage-matters";

/** Os oito cartões de parede. `PrintCardsButton` copia esta grade para a impressão. */
export function Cartoes() {
  return (
    <div role="region" aria-label="Cartões das oito etapas" tabIndex={0} className="-mx-6 overflow-x-auto px-6 pb-4 focus-visible:outline-3 focus-visible:outline-primary">
      <ol data-print-cards-area className="flex gap-4">
        {STAGES.map((s) => (
          <li key={s.id} className="esm-card flex w-[17rem] shrink-0 flex-col rounded-tl-3xl rounded-br-3xl border-2 border-base-content bg-base-100 p-6 text-base-content">
            <s.icon size={30} strokeWidth={1.8} aria-hidden />
            <p className="stage-display mt-6 text-3xl">{s.name}</p>
            <p className="font-bold">{s.translation}</p>
            <p className="mt-5 border-t-2 border-base-content pt-4 text-xl font-black leading-tight">{s.guidingQuestion}</p>
            <ul className="mt-4 list-disc space-y-2 pl-4 leading-6">
              {s.activities.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
