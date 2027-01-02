import { asset } from "@/lib/assets";
import { SwitchInput } from "./SwitchInput";
import { RangeInput } from "./RangeInput";
import { computeMissionBreakdown } from "@/features/scoring/lib/scores";
import { cn } from "@robostage/stageui";
import { MissionShell } from "./MissionShell";

export function MissionCard({
  mission,
  responses = {},
  onSelect,
  imagesEnabled = true,
  isBadgeEnabled = true,
}: MissionCardProps) {
  const { mainPoints, subPoints, total, gated, unmet } = computeMissionBreakdown(
    mission,
    responses,
  );

  const renderInput = (index: number, type: Mission["type"], value: number | undefined) => {
    if (type[0] === "switch") {
      return (
        <SwitchInput
          missionId={mission.id}
          index={index}
          options={type.slice(1).filter(Boolean).map(String)}
          value={value}
          onSelect={onSelect}
        />
      );
    }

    if (type[0] === "range") {
      return (
        <RangeInput
          missionId={mission.id}
          index={index}
          start={Number(type[1]) || 0}
          end={Number(type[2]) || 10}
          value={value}
          onSelect={onSelect}
        />
      );
    }

    return <span className="text-xs text-base-content/50">Tipo inválido</span>;
  };

  const subs = mission["sub-mission"] || [];
  const showPoints = mission.id !== "GP" && isBadgeEnabled;

  return (
    <MissionShell
      id={mission.id}
      name={mission.name}
      total={total}
      showPoints={showPoints}
      gated={gated}
      gatedText="Condição obrigatória não cumprida: esta missão e seus bônus pontuam 0."
      icon={
        mission.equipaments && (
          <figure className="ml-auto grid size-10 shrink-0 place-items-center">
            <img src={asset("/images/icons/NoEquip.png")} alt="Equipamentos" className="h-full w-full object-contain" />
          </figure>
        )
      }
      media={
        mission.image &&
        imagesEnabled && (
          <figure className="stage-dots mx-auto flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/60 p-2 [background-size:12px_12px] sm:mx-0 sm:w-1/5">
            <img src={mission.image} alt={`Missão ${mission.name}`} className="h-full w-full object-contain" />
          </figure>
        )
      }
    >
      {mission.mission && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-snug text-base-content/80">{mission.mission}</p>
            {showPoints && subs.length > 0 && (
              <span className="shrink-0 font-mono text-[11px] font-bold text-base-content/45">+{mainPoints}</span>
            )}
          </div>
          {renderInput(0, mission.type, responses[0])}
        </div>
      )}

      {subs.map((sub, idx) => {
        const value = responses[idx + 1];
        const points = subPoints[idx];
        const requiresUnmet = !gated && unmet.includes(idx);

        return (
          <div
            key={sub.id ?? `${mission.id}-sub${idx}`}
            className={cn("space-y-2", (mission.mission || idx > 0) && "border-t border-dashed border-base-300 pt-3")}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-sm leading-snug text-base-content/80">
                {sub.submission}
                {(sub.manual_tracking_required || sub.bonus_exclusive || sub.zero_whole_mission_if_false) && (
                  <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                    {sub.manual_tracking_required && (
                      <span className="rounded bg-warning/20 px-1.5 py-0.5 text-[10px] font-bold uppercase" title={sub.manual_tracking_note}>
                        Acompanhamento manual
                      </span>
                    )}
                    {sub.bonus_exclusive && (
                      <span className="rounded bg-secondary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-secondary">
                        Bônus exclusivo
                      </span>
                    )}
                    {sub.zero_whole_mission_if_false && (
                      <span
                        className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary"
                        title="Se esta condição não for cumprida, a missão inteira pontua 0."
                      >
                        Obrigatório
                      </span>
                    )}
                  </span>
                )}
              </p>
              {showPoints && sub.points !== 0 && (
                <span className="shrink-0 font-mono text-[11px] font-bold text-base-content/45">+{points}</span>
              )}
            </div>
            {sub.note && <p className="text-xs text-base-content/55">{sub.note}</p>}
            {requiresUnmet && (
              <p className="text-xs font-semibold text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]">
                Condição não cumprida — este bônus não pontua.
              </p>
            )}
            {renderInput(idx + 1, sub.type, value)}
          </div>
        );
      })}
    </MissionShell>
  );
}
