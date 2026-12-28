import { Share2 } from "lucide-react";
import { ToolButton } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { shareText, type Answer, type Reply } from "../lib/game";
import type { Puzzle } from "./TorqueGame";

export function Result({ puzzle, game, answers }: { puzzle: Puzzle; game: Reply & { moves: string[] }; answers: Answer[] }) {
  const { addToast } = useToast();
  const used = game.moves.length;

  async function share() {
    const text = shareText(puzzle.title, game, used, puzzle.rows, puzzle.length, window.location.origin + puzzle.url);
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        return await navigator.share({ text });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        // o menu do aparelho falhou: copia
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      addToast("Resultado copiado.");
    } catch {
      addToast("Não foi possível copiar o resultado.", "error");
    }
  }

  return (
    <section aria-label="Resultado" className="flex flex-col items-start gap-4 border-t border-base-300 pt-5">
      <p className="text-sm">{game.won ? `Você acertou em ${used} de ${puzzle.rows} linhas.` : answers.length > 1 ? "Não deu desta vez. As palavras eram:" : "Não deu desta vez. A palavra era:"}</p>
      {answers.map((a) => (
        <div key={a.word}>
          <h2 className="stage-display text-3xl">{a.word}</h2>
          {a.definition && <p className="mt-1.5 max-w-prose leading-relaxed">{a.definition}</p>}
        </div>
      ))}
      <ToolButton variant="primary" icon={<Share2 />} onClick={() => void share()}>
        Compartilhar
      </ToolButton>
    </section>
  );
}
