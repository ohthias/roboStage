import { cn } from "@robostage/stageui";
import { isMarks, type Mark, type Row } from "../lib/game";

/** Cada marca tem uma forma, além da cor: quadrado, círculo e quadrado riscado. */
export const MARKS: Record<Mark, { tile: string; text: string }> = {
  hit: { tile: "rounded-[4px] bg-success text-success-content", text: "no lugar certo" },
  near: { tile: "rounded-full bg-warning text-warning-content", text: "em outro lugar" },
  miss: { tile: "torque-miss rounded-[4px] text-base-content/80", text: "não está na palavra" },
};

/** Casa já jogada. O tamanho da letra acompanha o da grade. */
export function Tile({ letter, mark, delay, className }: { letter: string; mark: Mark; delay?: number; className?: string }) {
  return (
    <span
      style={delay === undefined ? undefined : { animationDelay: `${delay * 60}ms` }}
      className={cn("grid aspect-square place-items-center font-bold uppercase leading-none", MARKS[mark].tile, delay !== undefined && "torque-reveal", className)}
    >
      {letter}
    </span>
  );
}

/** Uma linha por escrito, para leitor de tela. */
export function describeRow(row: Row, guess: string): string {
  if (isMarks(row)) return row.map((m, i) => `${guess[i].toUpperCase()} ${MARKS[m].text}`).join(", ");
  return row ? `dica: a ${row.at + 1}ª letra é ${row.letter.toUpperCase()}` : "dica usada na outra palavra";
}
