import { ScoreOption } from "./RangeInput";
import { YesNo } from "./ScoreInputs";

export function SwitchInput({ missionId, index, options, value, onSelect }: SwitchInputProps) {
  // Sem rótulos próprios: Sim/Não (índice 1 = Sim, 0 = Não), como no MissionScorer da Stage UI.
  if (!options?.length) {
    return (
      <YesNo value={value === undefined ? undefined : value === 1} onChange={(yes) => onSelect(missionId, index, yes ? 1 : 0)} />
    );
  }

  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map((label, idx) => (
        <ScoreOption key={`${missionId}-switch-${index}-${idx}`} active={value === idx} onClick={() => onSelect(missionId, index, idx)}>
          {label}
        </ScoreOption>
      ))}
    </div>
  );
}
