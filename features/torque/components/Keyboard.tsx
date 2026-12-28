import type { ReactNode } from "react";
import { CornerDownLeft, Delete } from "lucide-react";
import { cn } from "@robostage/stageui";
import type { Mark } from "../lib/game";
import { MARKS } from "./marks";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const WORD = ["1ª palavra", "2ª palavra"];

type Props = {
  /** melhor marca de cada letra, uma lista por palavra */
  marks: Record<string, Mark>[];
  busy: boolean;
  onLetter: (letter: string) => void;
  onErase: () => void;
  onEnter: () => void;
};

export function Keyboard({ marks, busy, onLetter, onErase, onEnter }: Props) {
  return (
    <div role="group" aria-label="Teclado" className="flex w-full flex-col gap-1.5">
      {ROWS.map((row, r) => (
        <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
          {r === 2 && (
            <Key label="Enviar palavra" wide disabled={busy} onPress={onEnter}>
              <CornerDownLeft className="size-5" />
            </Key>
          )}
          {[...row].map((c) => (
            <LetterKey key={c} letter={c} marks={marks.map((m) => m[c])} onPress={() => onLetter(c)} />
          ))}
          {r === 2 && (
            <Key label="Apagar letra" wide onPress={onErase}>
              <Delete className="size-5" />
            </Key>
          )}
        </div>
      ))}
    </div>
  );
}

function LetterKey({ letter, marks, onPress }: { letter: string; marks: (Mark | undefined)[]; onPress: () => void }) {
  const known = marks.flatMap((m, i) => (m ? [marks.length > 1 ? `${MARKS[m].text} (${WORD[i]})` : MARKS[m].text] : []));
  const out = marks.every((m) => m === "miss");
  const [only] = marks;
  return (
    <Key
      label={[letter.toUpperCase(), ...known].join(", ")}
      onPress={onPress}
      className={cn(out ? cn("border-transparent", MARKS.miss.tile) : marks.length === 1 && only && cn("border-transparent", MARKS[only].tile))}
    >
      {letter}
      {marks.length > 1 && !out && (
        <span aria-hidden className="absolute inset-x-1 bottom-1 flex h-2.5 items-center justify-between">
          {marks.map((m, i) => (
            <span key={i} className={cn("size-2.5", m === "hit" && "rounded-[2px] bg-success", m === "near" && "rounded-full bg-warning", m === "miss" && "h-0.5 bg-base-content/60")} />
          ))}
        </span>
      )}
    </Key>
  );
}

function Key({ children, label, wide, disabled, className, onPress }: { children: ReactNode; label: string; wide?: boolean; disabled?: boolean; className?: string; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      // o clique não tira o foco da palavra: Enter e espaço seguem valendo para o jogo
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className={cn(
        "relative grid h-13 min-w-0 cursor-pointer touch-manipulation select-none place-items-center rounded-[4px] border border-base-300 bg-base-100 text-base font-semibold uppercase hover:border-base-content/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:opacity-60",
        wide ? "flex-[1.5]" : "flex-1",
        className,
      )}
    >
      {children}
    </button>
  );
}
