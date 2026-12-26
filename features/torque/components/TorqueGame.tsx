"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Check, CircleHelp, CornerDownLeft, Delete, RotateCw, Share2 } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolDialog, ToolScope, cn } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSpinner } from "@/components/kit";
import {
  ATTEMPTS,
  EMPTY_STATS,
  addResult,
  currentStreak,
  keyMarks,
  msToMidnight,
  plain,
  sanitizeSaved,
  shareText,
  type Mark,
  type SavedGame,
  type Stats,
  type TorqueReply,
  type TorqueToday,
} from "../lib/game";
import "./torque.css";

const KEY = "torque:v1";
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

/** cor, borda e símbolo diferentes: dá para jogar sem distinguir as cores */
const LOOK: Record<Mark, { tile: string; key: string; text: string }> = {
  hit: { tile: "border-solid border-success bg-success text-success-content", key: "bg-success text-success-content", text: "no lugar certo" },
  near: { tile: "border-dashed border-warning-content/70 bg-warning text-warning-content", key: "bg-warning text-warning-content", text: "em outro lugar" },
  miss: { tile: "border-solid border-base-300 bg-base-300 text-base-content/75", key: "bg-base-300 text-base-content/55 line-through", text: "não está na palavra" },
};

function Tile({ letter, mark, active, delay = 0, small }: { letter: string; mark?: Mark; active?: boolean; delay?: number; small?: boolean }) {
  return (
    <span
      style={mark && !small ? { animationDelay: `${delay * 70}ms` } : undefined}
      className={cn(
        "relative grid aspect-square w-full select-none place-items-center rounded-tl-[22%] rounded-br-[22%] rounded-tr-[6%] rounded-bl-[6%] border-2 font-bold uppercase leading-none",
        mark ? LOOK[mark].tile : active ? "border-base-content/60 bg-base-100" : "border-base-300 bg-base-100",
        mark && !small && "torque-turn",
      )}
    >
      {letter}
      {mark === "hit" && <Check aria-hidden className="absolute right-[7%] top-[7%] size-[26%]" strokeWidth={4} />}
      {mark === "near" && <RotateCw aria-hidden className="absolute right-[7%] top-[7%] size-[26%]" strokeWidth={3.5} />}
    </span>
  );
}

const read = () => {
  try {
    return sanitizeSaved(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return { game: null, stats: EMPTY_STATS };
  }
};

export default function TorqueGame() {
  const [today, setToday] = useState<TorqueToday | null>(null);
  const [game, setGame] = useState<SavedGame | null>(null);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; n: number; quiet: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<"help" | "stats" | null>(null);
  const { addToast } = useToast();
  /** há um jogo pela metade na tela */
  const playing = useRef(false);
  const shownDay = useRef<string | null>(null);
  const said = useRef(0);
  const say = useCallback((text: string, quiet = false) => setNotice({ text, n: ++said.current, quiet }), []);

  /** busca o jogo do dia; quem ficou com a aba aberta troca de palavra sozinho */
  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/torque", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const t = (await r.json()) as TorqueToday;
      const saved = read();
      setStats(saved.stats);
      if (shownDay.current !== t.day) setDraft("");
      shownDay.current = t.day;
      setToday(t);
      const mine = saved.game?.day === t.day && saved.game.length === t.length ? saved.game : null;
      setGame(mine ?? { day: t.day, length: t.length, guesses: [], marks: [], won: false, done: false, answer: null });
      setFailed(false);
      return saved;
    } catch {
      setFailed(true);
      return null;
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o jogo do dia vem do servidor e o progresso, do navegador
    void refresh().then((s) => {
      if (s && !s.stats.played && !s.game) setDialog("help");
    });
  }, [refresh]);

  const day = today?.day;
  useEffect(() => {
    if (!day) return;
    // jogo pela metade fica na tela até acabar; o servidor aceita o dia anterior
    const check = () => {
      if (document.visibilityState === "visible" && !playing.current) void refresh();
    };
    const timer = setTimeout(check, msToMidnight(Date.now()) + 1500);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [day, refresh]);
  useEffect(() => {
    playing.current = !!game && !game.done && game.guesses.length > 0;
  }, [game]);

  const length = today?.length ?? 0;
  const over = !game || game.done;

  async function submit() {
    if (!today || !game || over || sending) return;
    if (draft.length < length) return say(`Faltam ${length - draft.length} ${length - draft.length === 1 ? "letra" : "letras"}.`);
    if (game.guesses.includes(draft)) return say("Você já tentou essa palavra.");
    setSending(true);
    try {
      const guesses = [...game.guesses, draft];
      const r = await fetch("/api/torque", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day: today.day, guesses }) });
      const body = (await r.json().catch(() => null)) as (TorqueReply & { error?: string; message?: string }) | null;
      if (!r.ok || !body?.marks) {
        say(body?.message ?? "Não foi possível conferir a palavra. Tente de novo.");
        if (body?.error === "day") void refresh();
        return;
      }
      const next: SavedGame = { ...game, guesses, marks: body.marks, won: body.won, done: body.done, answer: body.answer ?? null };
      const nextStats = body.done ? addResult(stats, today.day, body.won, guesses.length) : stats;
      setGame(next);
      setStats(nextStats);
      setDraft("");
      const row = body.marks[guesses.length - 1];
      say([...draft].map((c, i) => `${c.toUpperCase()} ${LOOK[row[i]].text}`).join(", ") + (body.won ? ". Você acertou!" : body.done ? `. Fim de jogo: a palavra era ${body.answer?.word}.` : "."), true);
      try {
        window.localStorage.setItem(KEY, JSON.stringify({ game: next, stats: nextStats }));
      } catch {
        // sem armazenamento: o jogo segue, mas não fica guardado
      }
    } catch {
      say("Sem conexão. Sua palavra continua aqui: tente de novo.");
    } finally {
      setSending(false);
    }
  }

  const press = (k: string) => {
    if (over || sending) return;
    if (k === "enter") return void submit();
    if (k === "back") return setDraft((d) => d.slice(0, -1));
    setDraft((d) => (d.length < length ? d + k : d));
  };
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialog) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if (e.key === "Enter") {
        // Enter em um botão focado aciona o botão, não a palavra
        if (t.closest("button, a")) return;
        pressRef.current("enter");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        pressRef.current("back");
      } else {
        const c = plain(e.key);
        if (/^[a-z]$/.test(c)) pressRef.current(c);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [dialog]);

  async function share() {
    if (!game || !today) return;
    const text = shareText(today.number, game.marks, game.won, `${window.location.origin}/torque`);
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      const sent = await navigator.share({ text }).then(
        () => true,
        (e: unknown) => e instanceof DOMException && e.name === "AbortError",
      );
      if (sent) return;
    }
    navigator.clipboard.writeText(text).then(
      () => addToast("Resultado copiado."),
      () => addToast("Não foi possível copiar o resultado.", "error"),
    );
  }

  if (failed && !today)
    return (
      <ToolScope className="mx-auto flex w-full max-w-md flex-col gap-3 bg-transparent">
        <InlineAlert type="error" title="O jogo de hoje não carregou">
          Confira sua conexão e tente de novo.
        </InlineAlert>
        <ToolButton variant="primary" onClick={() => void refresh()}>
          Tentar de novo
        </ToolButton>
      </ToolScope>
    );
  if (!today || !game)
    return (
      <div className="grid h-96 place-items-center">
        <ToolSpinner size="md" aria-label="Carregando o jogo de hoje" />
      </div>
    );

  const letters = keyMarks(game.guesses, game.marks);
  const rows = Array.from({ length: ATTEMPTS }, (_, r) => r);
  return (
    <ToolScope className="flex w-full flex-col items-center gap-4 bg-transparent">
      <div className="flex w-full max-w-lg items-center gap-2">
        <p className="text-sm text-base-content/70">
          <b className="text-base-content">Nº {today.number}</b>, {length} letras
        </p>
        <span className="flex-1" />
        <IconButton label="Como jogar" icon={<CircleHelp />} onClick={() => setDialog("help")} />
        <IconButton label="Estatísticas" icon={<BarChart3 />} onClick={() => setDialog("stats")} />
      </div>

      <div
        className="flex w-full flex-col gap-1.5"
        style={{ maxWidth: `min(100%, ${length * 3.6}rem)`, fontSize: `min(1.7rem, ${(52 / length).toFixed(2)}vw)` }}
      >
        {rows.map((r) => {
          const guess = game.guesses[r];
          const current = r === game.guesses.length && !game.done;
          const text = guess ?? (current ? draft : "");
          return (
            <div
              key={r}
              role="img"
              aria-label={
                guess
                  ? `Tentativa ${r + 1}: ${[...guess].map((c, i) => `${c.toUpperCase()} ${LOOK[game.marks[r][i]].text}`).join(", ")}`
                  : `Tentativa ${r + 1}: ${text ? text.toUpperCase() : "vazia"}`
              }
            >
              {/* a chave reinicia o tremor a cada aviso */}
              <div
                key={current ? notice?.n : "fixed"}
                className={cn("grid gap-1.5", current && notice && !notice.quiet && "torque-slip")}
                style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
              >
                {Array.from({ length }, (_, i) => (
                  <Tile key={i} letter={text[i] ?? ""} mark={guess ? game.marks[r][i] : undefined} active={current && i === draft.length} delay={i} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* o resultado de cada letra já está na grade: por escrito, só para leitor de tela */}
      <p role="status" className="min-h-5 text-center text-sm font-medium">
        <span className={cn(notice?.quiet && "sr-only")}>{notice?.text}</span>
      </p>

      {game.done && game.answer ? (
        <section aria-label="Resultado" className="flex w-full max-w-lg flex-col items-center gap-3 rounded-lg border border-base-300 bg-base-100 p-5 text-center">
          <p className="text-sm text-base-content/70">{game.won ? `Você acertou em ${game.guesses.length} de ${ATTEMPTS}.` : "Não foi desta vez. A palavra era:"}</p>
          <h2 className="stage-display text-3xl">{game.answer.word}</h2>
          <p className="max-w-sm text-base leading-relaxed">{game.answer.definition}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <ToolButton variant="primary" icon={<Share2 />} onClick={() => void share()}>
              Compartilhar
            </ToolButton>
            <ToolButton icon={<BarChart3 />} onClick={() => setDialog("stats")}>
              Estatísticas
            </ToolButton>
          </div>
          <Countdown />
        </section>
      ) : (
        <div role="group" aria-label="Teclado" className="flex w-full max-w-lg flex-col gap-1.5">
          {ROWS.map((row, r) => (
            <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
              {r === 2 && (
                <Key label="Enviar palavra" wide onPress={() => press("enter")} disabled={sending}>
                  <CornerDownLeft className="size-5" />
                </Key>
              )}
              {[...row].map((c) => (
                <Key key={c} label={`${c.toUpperCase()}${letters[c] ? `, ${LOOK[letters[c]].text}` : ""}`} mark={letters[c]} onPress={() => press(c)}>
                  {c}
                </Key>
              ))}
              {r === 2 && (
                <Key label="Apagar letra" wide onPress={() => press("back")}>
                  <Delete className="size-5" />
                </Key>
              )}
            </div>
          ))}
        </div>
      )}

      <ToolDialog open={dialog === "help"} onClose={() => setDialog(null)} title="Como jogar" size="sm" footer={<ToolButton variant="primary" onClick={() => setDialog(null)}>Jogar</ToolButton>}>
        <div className="flex flex-col gap-4 text-sm leading-relaxed">
          <p>
            Descubra o termo de robótica do dia em {ATTEMPTS} tentativas. A palavra é a mesma para todo mundo e muda à meia-noite de Brasília.
          </p>
          <ul className="flex flex-col gap-2.5">
            {(
              [
                ["hit", "A letra está no lugar certo."],
                ["near", "A letra existe, mas em outro lugar."],
                ["miss", "A letra não está na palavra."],
              ] as const
            ).map(([m, t]) => (
              <li key={m} className="flex items-center gap-3">
                <span className="w-10 shrink-0 text-lg">
                  <Tile letter="r" mark={m} small />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <p>Não precisa digitar acentos: eles aparecem no resultado. Ç vale como C. Uma letra repetida só fica marcada quantas vezes existir na palavra.</p>
          <p>Valem como tentativa as palavras comuns do português. Se uma não for aceita, você não perde a vez.</p>
        </div>
      </ToolDialog>
      <StatsDialog open={dialog === "stats"} onClose={() => setDialog(null)} stats={stats} today={today.day} />
    </ToolScope>
  );
}

function Key({ children, label, mark, wide, disabled, onPress }: { children: React.ReactNode; label: string; mark?: Mark; wide?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      className={cn(
        "grid h-13 min-w-0 touch-manipulation select-none place-items-center rounded-md text-base font-semibold uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:opacity-60",
        wide ? "flex-[1.5]" : "flex-1",
        mark ? LOOK[mark].key : "border border-base-300 bg-base-100 hover:bg-base-200",
      )}
    >
      {children}
    </button>
  );
}

function StatsDialog({ open, onClose, stats, today }: { open: boolean; onClose: () => void; stats: Stats; today: string }) {
  const top = Math.max(1, ...stats.dist);
  return (
    <ToolDialog open={open} onClose={onClose} title="Suas estatísticas" description="Ficam só neste navegador." size="sm">
      <dl className="mb-5 grid grid-cols-4 gap-2 text-center">
        {[
          ["Jogos", stats.played],
          ["Acertos", `${stats.played ? Math.round((stats.won / stats.played) * 100) : 0}%`],
          ["Sequência", currentStreak(stats, today)],
          ["Recorde", stats.best],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse">
            <dt className="text-xs text-base-content/65">{k}</dt>
            <dd className="text-2xl font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 text-xs font-bold">Acertos por número de tentativas</h3>
      <ol className="flex flex-col gap-1 text-xs tabular-nums">
        {stats.dist.map((n, i) => (
          <li key={i} className="flex items-center gap-2" aria-label={`${i + 1}: ${n}`}>
            <span className="w-3">{i + 1}</span>
            <span className={cn("min-w-6 rounded-sm px-1.5 py-0.5 text-right font-bold", n ? "bg-success text-success-content" : "bg-base-300")} style={{ width: `${(n / top) * 100}%` }}>
              {n}
            </span>
          </li>
        ))}
      </ol>
    </ToolDialog>
  );
}

function Countdown() {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setMs(msToMidnight(Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (ms === null) return null;
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="text-sm text-base-content/70">
      Próxima palavra em <b className="tabular-nums text-base-content">{`${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`}</b>
    </p>
  );
}
