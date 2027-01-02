import { cn } from "@robostage/stageui";
import { isMarks, type Board as BoardState, type Row } from "../lib/game";
import type { Draft } from "../lib/draft";
import { Tile, describeRow } from "./marks";

type Props = {
  board: BoardState;
  moves: readonly string[];
  rows: number;
  length: number;
  /** `null` quando o jogo acabou */
  draft: Draft | null;
  onPick: (at: number) => void;
  /** linha recém-jogada, que aparece letra por letra */
  fresh: number | null;
  /** muda a cada palavra recusada, para repetir o tremor */
  refused: number;
  /** no binário, "1ª palavra" ou "2ª palavra" */
  name?: string;
};

export function Board({ board, moves, rows, length, draft, onPick, fresh, refused, name }: Props) {
  const current = draft && !board.solved ? board.rows.length : -1;
  const grid = { gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` };
  const label = (r: number, text: string) => `${name ? `${name}, linha` : "Linha"} ${r + 1}: ${text}`;
  return (
    <div className="@container min-w-0 flex-1" style={{ maxWidth: `${length * 3.4}rem` }}>
      <div className="flex flex-col gap-1" style={{ fontSize: `min(1.75rem, ${52 / length}cqw)` }}>
        {Array.from({ length: rows }, (_, r) => {
          const row = board.rows[r];
          if (row !== undefined)
            return (
              <div key={r} role="img" aria-label={label(r, describeRow(row, moves[r]))} className="grid gap-1" style={grid}>
                <PlayedRow row={row} guess={moves[r]} length={length} fresh={r === fresh} />
              </div>
            );
          if (r === current && draft)
            return (
              <div key={`atual-${refused}`} role="group" aria-label={label(r, "sua palavra")} className={cn("grid gap-1", refused > 0 && "torque-refuse")} style={grid}>
                {draft.cells.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    tabIndex={-1}
                    aria-label={`${i + 1}ª letra: ${c ? c.toUpperCase() : "vazia"}`}
                    aria-current={i === draft.at || undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onPick(i)}
                    className={cn(
                      "grid aspect-square cursor-pointer place-items-center rounded-[4px] border-2 bg-base-100 font-bold uppercase leading-none",
                      i === draft.at ? "border-base-content" : "border-base-content/30",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            );
          return (
            <div key={r} aria-hidden className={cn("grid gap-1", board.solved && "invisible")} style={grid}>
              {Array.from({ length }, (_, i) => (
                <span key={i} className="aspect-square rounded-[4px] border border-base-300" />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PlayedRow({ row, guess, length, fresh }: { row: Row; guess: string; length: number; fresh: boolean }) {
  if (isMarks(row)) return row.map((m, i) => <Tile key={i} letter={guess[i]} mark={m} delay={fresh ? i : undefined} />);
  return Array.from({ length }, (_, i) =>
    row?.at === i ? (
      <span key={i} className={cn("grid aspect-square place-items-center rounded-[4px] border-2 border-success font-bold uppercase leading-none", fresh && "torque-reveal")}>
        {row.letter}
      </span>
    ) : (
      <span key={i} className="grid aspect-square place-items-center text-base-content/40">
        ·
      </span>
    ),
  );
}
