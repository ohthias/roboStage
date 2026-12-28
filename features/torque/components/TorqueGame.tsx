"use client";

import { useCallback, useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { InlineAlert, ToolButton, cn } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";
import { dayKey } from "../lib/days";
import { blanks, emptyDraft, erase, missingText, moveTo, type } from "../lib/draft";
import { HINT, canHint, emptyBoards, keyMarks, type Reply } from "../lib/game";
import { saveMoves } from "../lib/progress";
import { Board } from "./Board";
import { Keyboard } from "./Keyboard";
import { Result } from "./Result";
import { describeRow } from "./marks";
import { loadProgress, updateProgress } from "./progress-store";
import { usePhysicalKeyboard } from "./use-physical-keyboard";
import "./torque.css";

export type Puzzle = {
  /** chave das jogadas guardadas no navegador */
  id: string;
  /** "Torque nº 3, fácil", no texto compartilhado */
  title: string;
  url: string;
  length: number;
  words: number;
  rows: number;
  /** o que identifica este jogo para o servidor */
  request: { mode: string; day: string } | { turma: string };
};

type Game = Reply & { moves: string[] };
type Failure = { error?: string; message: string };

const newGame = (words: number): Game => ({ moves: [], boards: emptyBoards(words), done: false, won: false });
const OFFLINE = "Sem conexão. Sua palavra continua aqui: tente de novo.";

async function ask(request: Puzzle["request"], moves: string[]): Promise<Reply | Failure> {
  try {
    const r = await fetch("/api/torque", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...request, moves }) });
    const body = (await r.json()) as Partial<Reply & Failure>;
    if (r.ok && body.boards) return body as Reply;
    return { error: body.error, message: body.message ?? "Não foi possível conferir a palavra. Tente de novo." };
  } catch {
    return { message: OFFLINE };
  }
}

/** Um jogo. Troque a `key` junto com o `puzzle.id` para começar outro. */
export function TorqueGame({ puzzle, paused, onPlaying, onDone, onExpired }: {
  puzzle: Puzzle;
  /** há um diálogo aberto */
  paused?: boolean;
  /** avisa se há um jogo pela metade */
  onPlaying?: (playing: boolean) => void;
  /** também chamado ao abrir um jogo já terminado */
  onDone?: (won: boolean, used: number) => void;
  onExpired?: () => void;
}) {
  const { id, length, words, rows, request } = puzzle;
  const [game, setGame] = useState<Game | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => emptyDraft(length));
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<number | null>(null);
  const [refused, setRefused] = useState(0);
  /** `spoken`: a tela já mostra; o texto é só para leitor de tela */
  const [notice, setNotice] = useState<{ text: string; spoken?: boolean } | null>(null);

  const restore = useCallback(async () => {
    const moves = loadProgress().games[id];
    if (!moves) return setGame(newGame(words));
    const reply = await ask(request, moves);
    if ("boards" in reply) {
      setGame({ ...reply, moves });
      setBroken(null);
      if (reply.done) onDone?.(reply.won, moves.length);
    } else if (reply.error) setGame(newGame(words));
    else setBroken(reply.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- o jogo não muda enquanto o componente existe
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- as jogadas estão no navegador
    void restore();
  }, [restore]);

  const playing = !!game && !game.done && game.moves.length > 0;
  useEffect(() => {
    onPlaying?.(playing);
  }, [playing, onPlaying]);

  const refuse = (text: string) => {
    setNotice({ text });
    setRefused((n) => n + 1);
  };

  async function send(move: string) {
    if (!game || game.done || busy) return;
    setBusy(true);
    const moves = [...game.moves, move];
    const reply = await ask(request, moves);
    setBusy(false);
    if (!("boards" in reply)) {
      refuse(reply.message);
      if (reply.error === "day") onExpired?.();
      return;
    }
    updateProgress((p) => saveMoves(p, id, moves, dayKey(Date.now())));
    setGame({ ...reply, moves });
    setFresh(moves.length - 1);
    if (move !== HINT) setDraft(emptyDraft(length));
    setNotice({ text: narrate(reply, moves), spoken: true });
    if (reply.done) onDone?.(reply.won, moves.length);
  }

  function enter() {
    const [gap] = blanks(draft);
    if (gap !== undefined) {
      refuse(missingText(draft));
      return setDraft(moveTo(draft, gap));
    }
    const word = draft.cells.join("");
    if (game?.moves.includes(word)) return refuse("Você já tentou essa palavra.");
    void send(word);
  }

  const active = !!game && !game.done && !busy;
  const keys = {
    letter: (c: string) => active && setDraft((d) => type(d, c)),
    erase: () => active && setDraft(erase),
    move: (step: number) => active && setDraft((d) => moveTo(d, d.at + step)),
    enter: () => active && enter(),
  };
  usePhysicalKeyboard(active && !paused, keys);

  if (broken)
    return (
      <div className="flex w-full flex-col items-start gap-3">
        <InlineAlert type="error" title="Seu jogo não carregou">
          Confira sua conexão. As jogadas continuam guardadas.
        </InlineAlert>
        <ToolButton onClick={() => void restore()}>Tentar de novo</ToolButton>
      </div>
    );
  if (!game)
    return (
      <div className="grid h-80 place-items-center">
        <ToolSpinner size="md" aria-label="Carregando o jogo" />
      </div>
    );

  const used = game.moves.length;
  const hintable = canHint(game.boards, used, rows, length);
  return (
    <div className="flex w-full flex-col gap-4">
      <div className={cn("flex w-full justify-center", words > 1 && "gap-4 sm:gap-8")}>
        {game.boards.map((board, i) => (
          <Board
            key={i}
            board={board}
            moves={game.moves}
            rows={rows}
            length={length}
            draft={game.done ? null : draft}
            onPick={(at) => active && setDraft((d) => moveTo(d, at))}
            fresh={fresh}
            refused={refused}
            name={words > 1 ? `${i + 1}ª palavra` : undefined}
          />
        ))}
      </div>

      <div className={cn("flex min-h-9 items-center justify-between gap-3", game.done && "sr-only")}>
        <p role="status" className="text-sm font-semibold">
          <span className={cn(notice?.spoken && "sr-only")}>{notice?.text}</span>
        </p>
        {!game.done && (
          <ToolButton
            icon={<Lightbulb />}
            disabled={!hintable || busy}
            title={hintable ? undefined : used >= rows - 1 ? "Na última linha não dá para pedir dica." : "Só falta uma letra."}
            onClick={() => void send(HINT)}
            className="shrink-0"
          >
            Dica: gasta 1 linha
          </ToolButton>
        )}
      </div>

      {game.done && game.answers ? (
        <Result puzzle={puzzle} game={game} answers={game.answers} />
      ) : (
        // palavra já acertada sai do teclado: as teclas passam a falar só da que falta
        <Keyboard marks={game.boards.filter((b) => !b.solved).map((b) => keyMarks(game.moves, b))} busy={busy} onLetter={keys.letter} onErase={keys.erase} onEnter={keys.enter} />
      )}
    </div>
  );
}

/** A última jogada por escrito. */
function narrate(reply: Reply, moves: string[]): string {
  const r = moves.length - 1;
  const rows = reply.boards.flatMap((b, i) => (b.rows[r] === undefined ? [] : [`${reply.boards.length > 1 ? `${i + 1}ª palavra: ` : ""}${describeRow(b.rows[r], moves[r])}`]));
  const end = reply.won ? "Você acertou!" : reply.done ? `Fim de jogo. Resposta: ${reply.answers?.map((a) => a.word).join(" e ")}.` : "";
  return `${rows.join(". ")}. ${end}`.trim();
}
