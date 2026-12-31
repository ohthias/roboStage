"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AppWindow, ArrowLeft, ArrowRight, LayoutGrid, Maximize, Palette, Pause, PenLine, Play, QrCode, Radio, Shuffle, Trophy, Users, X } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { toolButton } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { qrMatrix, qrPath } from "@/lib/qr";
import { saveLook, setLiveStep } from "../../actions/organize";
import type { Presentation } from "../../lib/lessons.server";
import { leftOf, mmss, presentReducer, readState, type PresentAction, type PresentState } from "../../lib/presentation";
import { back, clampPos, deckOf, forward, readLook, THEMES, type Look, type Pos } from "../../lib/slides";
import { Blackboard } from "./Blackboard";
import { ClassPicker, GroupMaker, Scoreboard } from "./ClassTools";
import { LessonHtml } from "./LessonHtml";
import { LessonTrack } from "./LessonTrack";
import { LookPanel, pageOf, partsOf, slideKey, SlideGrid, viewOf } from "./SlideDeck";
import { lookProps, SlideThumb, StageSlide } from "./StageSlide";

type View = "telao" | "professor";
type Msg = { state?: unknown; look?: unknown; hello?: true };

/** As duas janelas mandam: quem muda avisa a outra, que só copia. */
function useShared(id: string, first: number | null, count: number, look: Look, setLook: (l: Look) => void) {
  const [state, dispatch] = useReducer((s: PresentState, a: PresentAction | { type: "copy"; state: PresentState }) => (a.type === "copy" ? a.state : presentReducer(s, a)), { step: 0, page: 0, beat: 0, clock: { left: (first ?? 0) * 60, endsAt: null } });
  const channel = useRef<BroadcastChannel | null>(null);
  const latest = useRef(state);
  const mine = useRef(false);
  const seen = useRef(look);
  useEffect(() => {
    seen.current = look;
  }, [look]);
  useEffect(() => {
    latest.current = state;
    if (mine.current) channel.current?.postMessage({ state } satisfies Msg);
    mine.current = false;
  }, [state]);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const c = new BroadcastChannel(`robostage:aula:${id}`);
    channel.current = c;
    c.onmessage = (e: MessageEvent<Msg>) => {
      if (e.data?.hello) c.postMessage({ state: latest.current, look: seen.current } satisfies Msg);
      if (e.data?.look) setLook(readLook(e.data.look));
      const next = readState(e.data?.state, count);
      if (next) dispatch({ type: "copy", state: next });
    };
    c.postMessage({ hello: true } satisfies Msg);
    return () => {
      channel.current = null;
      c.close();
    };
  }, [id, count, setLook]);
  const send = useCallback((a: PresentAction) => {
    mine.current = true;
    dispatch(a);
  }, []);
  const tellLook = useCallback((l: Look) => channel.current?.postMessage({ look: l } satisfies Msg), []);
  return [state, send, tellLook] as const;
}

function useNow(running: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [running]);
  return now;
}
/** Três toques curtos. Sem áudio liberado, o relógio vermelho já avisa. */
function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((at) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.2, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.2);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* sem som */
  }
}

const PANELS = { visual: "Visual", sorteio: "Sortear", grupos: "Grupos", placar: "Placar", turma: "Link da turma" } as const;
type Panel = keyof typeof PANELS;

export function Presenter({ lesson, view, canGoLive }: { lesson: Presentation; view: View; canGoLive: boolean }) {
  const { sections } = lesson;
  const count = sections.length;
  const [look, setLook] = useState(lesson.look);
  const [state, send, tellLook] = useShared(lesson.id, sections[0]?.minutes ?? null, count, look, setLook);
  const { clock } = state;
  const parts = useMemo(() => partsOf(lesson, look), [lesson, look]);
  const deck = useMemo(() => deckOf(parts), [parts]);
  const at = clampPos(state, deck, look.reveal);
  const { step, page } = at;
  const running = clock.endsAt !== null;
  const now = useNow(running);
  const left = running && now === 0 ? clock.left : leftOf(clock, now);
  const over = running && left === 0;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [board, setBoard] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const { addToast } = useToast();
  const titles = useMemo(() => sections.map((s) => s.title), [sections]);
  const goTo = useCallback((to: Pos | null) => to && send({ type: "go", to, minutes: sections[to.step].minutes }), [send, sections]);
  const go = useCallback((i: number) => i >= 0 && i < count && goTo({ step: i, page: 0, beat: 0 }), [goTo, count]);
  const ahead = count ? forward(state, deck, look.reveal) : null;
  const behind = count ? back(state, deck, look.reveal) : null;
  const [grid, setGrid] = useState(false);
  const [dark, setDark] = useState(false);

  // Guarda depois de parar de mexer. Quem só vê a equipe muda apenas a própria tela.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeLook = (l: Look) => {
    setLook(l);
    tellLook(l);
    if (!canGoLive) return;
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(
      () =>
        void saveLook(lesson.id, l)
          .catch(() => null)
          .then((r) => !r?.ok && addToast(r?.error ?? "Sem conexão. O visual vale só nesta tela.", "error")),
      700,
    );
  };

  const here = `${step}/${page}`;
  const [shown, setShown] = useState(here);
  if (shown !== here) {
    setShown(here);
    setChallenge(null);
    setGrid(false);
  }
  // O aviso sonoro toca uma vez, e só no telão.
  useEffect(() => {
    if (over && view === "telao") beep();
  }, [over, view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
      // Passador de slides manda PageDown, PageUp e "b" ou "." para apagar a tela.
      if (e.key === "ArrowRight" || e.key === "PageDown") goTo(ahead);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") goTo(behind);
      else if (e.key === "b" || e.key === "B" || e.key === ".") setDark((d) => !d);
      else if (e.key === "Escape") {
        setGrid(false);
        setDark(false);
        setPanel(null);
        setBoard(false);
        setChallenge(null);
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, ahead, behind]);

  // Ao vivo: avisa a cada troca e a cada minuto, para o celular da turma saber que continua.
  useEffect(() => {
    if (!live) return;
    const tell = () =>
      void setLiveStep(lesson.id, step)
        .catch(() => null)
        .then((r) => {
          if (r && !r.ok) {
            setLive(false);
            addToast(r.error, "error");
          }
        });
    tell();
    const t = setInterval(tell, 60_000);
    return () => clearInterval(t);
  }, [live, step, lesson.id, addToast]);
  const toggleLive = () => {
    setLive(!live);
    if (live) void setLiveStep(lesson.id, null).catch(() => null);
  };
  useEffect(() => {
    const awake = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").catch(() => null);
    return () => void awake?.then((l) => l?.release());
  }, []);

  if (!count)
    return (
      <main id="conteudo" className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <h1 className="text-3xl font-black">Esta aula ainda está vazia</h1>
          <p className="mt-2">Escreva a aula com um título para cada parte. Cada um vira uma tela.</p>
          <Link href={`/dashboard/documents/${lesson.id}`} className={toolButton({ variant: "primary", size: "md", className: "mt-5" })}>
            Escrever a aula
          </Link>
        </div>
      </main>
    );

  const s = sections[step];
  const slide = parts[step].slides[page];
  const next = sections[step + 1];
  const timer = (
    <div className="flex items-center gap-1.5">
      <span role="timer" aria-label="Tempo desta parte" className={cn("min-w-[4.5rem] text-center text-2xl font-black tabular-nums", over && "rounded-md bg-error px-2 text-error-content")}>
        {mmss(left)}
      </span>
      <ToolButton size="md" icon={running && !over ? <Pause /> : <Play />} disabled={left === 0} aria-label={running ? "Pausar o tempo" : "Começar o tempo"} onClick={() => send({ type: running ? "pause" : "start", now: Date.now() })} />
      <ToolButton size="md" onClick={() => send({ type: "add", seconds: 60, now: Date.now() })}>
        +1 min
      </ToolButton>
      {left > 0 && (
        <ToolButton size="md" onClick={() => send({ type: "set", seconds: 0 })}>
          Zerar
        </ToolButton>
      )}
    </div>
  );
  const move = (
    <div className="flex gap-1.5">
      <ToolButton size="md" icon={<ArrowLeft />} aria-label="Voltar" disabled={!behind} onClick={() => goTo(behind)} />
      <ToolButton size="md" variant="primary" icon={<ArrowRight />} disabled={!ahead} onClick={() => goTo(ahead)}>
        {ahead ? "Avançar" : "Fim da aula"}
      </ToolButton>
    </div>
  );

  if (view === "professor")
    return (
      <main id="conteudo" className="min-h-dvh bg-base-100 p-5">
        <h1 className="text-lg font-black">Roteiro do professor</h1>
        <p className="text-sm text-base-content/80">Esta janela é só sua. O que mudar aqui muda no telão.</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-base-300 p-4">
          <div>
            <p className="text-sm">
              Parte {step + 1} de {count}
              {parts[step].slides.length > 1 && `, slide ${page + 1} de ${parts[step].slides.length}`}
            </p>
            <p className="text-2xl font-black leading-tight">{s.title}</p>
            <p className="mt-1 text-sm">{next ? `Depois: ${next.title}` : "É a última parte."}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            {timer}
            {move}
          </div>
        </div>
        <LessonTrack titles={titles} current={step} onGo={go} className="my-3" />
        <div className="mb-5 flex flex-wrap gap-5">
          <figure>
            <SlideThumb slide={viewOf(lesson, parts, look, step, page)} look={look} width={320} className="border border-base-content/30" />
            <figcaption className="mt-1 text-sm">No telão{look.reveal && slide.items > 0 && `, ${at.beat} de ${slide.items} itens`}</figcaption>
          </figure>
          {ahead && (ahead.step !== step || ahead.page !== page) && (
            <figure>
              <SlideThumb slide={viewOf(lesson, parts, look, ahead.step, ahead.page)} look={look} width={224} className="border border-base-content/30" />
              <figcaption className="mt-1 text-sm">Depois</figcaption>
            </figure>
          )}
        </div>
        {lesson.plan ? (
          <article data-theme="lightScheme" className="rounded-xl bg-white p-5 text-neutral-900 [color-scheme:light]">
            <h2 className="text-2xl font-black">{lesson.plan.title}</h2>
            <LessonHtml html={lesson.plan.html} className="aula" />
          </article>
        ) : (
          <p className="rounded-xl border border-dashed border-base-content/30 p-5 text-sm">Esta aula não está ligada a um plano. Em Planos e aulas, abra o menu dela e escolha “Ligar a um plano” para ver o seu roteiro aqui.</p>
        )}
      </main>
    );

  const tool = (id: Panel, icon: ReactNode) => (
    <ToolButton size="md" icon={icon} aria-pressed={panel === id} aria-label={PANELS[id]} title={PANELS[id]} onClick={() => setPanel(panel === id ? null : id)}>
      <span className={id === "visual" ? "max-xl:hidden" : "max-2xl:hidden"}>{PANELS[id]}</span>
    </ToolButton>
  );
  return (
    <main id="conteudo" {...lookProps(look)} className="look flex h-dvh flex-col">
      <header className="flex items-center gap-4 px-4 pt-2 sm:px-8">
        <LessonTrack titles={titles} current={step} onGo={go} className="mx-auto h-[4.5rem] max-w-6xl flex-1" />
      </header>
      <div className="relative flex min-h-0 flex-1">
        <section className="relative min-w-0 flex-1" aria-live="polite">
          {challenge ? (
            <div className="flex h-full flex-col">
              <div className="px-4 pb-2 sm:px-8">
                <ToolButton icon={<ArrowLeft />} onClick={() => setChallenge(null)}>
                  Voltar para a aula
                </ToolButton>
              </div>
              <iframe src={challenge} title="Simulador do resgate" className="w-full flex-1 border-t border-(--sl-line)" />
            </div>
          ) : (
            <StageSlide key={`slide-${here}`} slide={viewOf(lesson, parts, look, step, page)} big={look.big} beat={look.reveal ? at.beat : null} onChallenge={setChallenge} />
          )}
          {board && <Blackboard key={`quadro-${here}`} dark={THEMES[look.theme].dark} onClose={() => setBoard(false)} />}
          {parts[step].slides.length > 1 && !challenge && (
            <p className="pointer-events-none absolute bottom-2 right-4 text-sm font-semibold tabular-nums opacity-80">
              <span className="sr-only">Slide </span>
              {page + 1}/{parts[step].slides.length}
            </p>
          )}
        </section>
        {grid && <SlideGrid lesson={lesson} parts={parts} look={look} at={at} onPick={(st, pg) => { goTo({ step: st, page: pg, beat: 0 }); setGrid(false); }} />}
        {panel && (
          <aside aria-label={PANELS[panel]} className="absolute inset-y-0 right-0 z-20 w-full overflow-y-auto border-l border-base-300 bg-base-100 p-5 text-base-content sm:relative sm:w-96 sm:shrink-0">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-2xl font-black tracking-tight">{PANELS[panel]}</h2>
              <ToolButton icon={<X />} aria-label="Fechar" onClick={() => setPanel(null)} />
            </div>
            {panel === "visual" && <LookPanel look={look} slide={slide} slideId={slideKey(s.title, pageOf(step, page, look))} onChange={changeLook} saved={canGoLive} />}
            {panel === "sorteio" && <ClassPicker className={lesson.className} />}
            {panel === "grupos" && <GroupMaker className={lesson.className} />}
            {panel === "placar" && <Scoreboard id={lesson.id} />}
            {panel === "turma" && <ClassLink slug={lesson.slug} live={live} changed={lesson.changed} canGoLive={canGoLive} onLive={toggleLive} />}
          </aside>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-(--sl-line) px-4 py-2.5 sm:px-6">
        {timer}
        <div role="toolbar" aria-label="Ferramentas da aula" className="flex flex-wrap gap-1.5">
          <ToolButton size="md" icon={<LayoutGrid />} aria-pressed={grid} aria-label="Todos os slides" title="Todos os slides" onClick={() => setGrid(!grid)}>
            <span className="max-xl:hidden">Slides</span>
          </ToolButton>
          {tool("visual", <Palette />)}
          <ToolButton size="md" icon={<PenLine />} aria-pressed={board} aria-label="Quadro" title="Desenhar por cima" onClick={() => setBoard(!board)}>
            <span className="max-xl:hidden">Quadro</span>
          </ToolButton>
          {tool("sorteio", <Shuffle />)}
          {tool("grupos", <Users />)}
          {tool("placar", <Trophy />)}
          {tool("turma", live ? <Radio className="text-error" /> : <QrCode />)}
          <ToolButton size="md" icon={<AppWindow />} className="max-sm:hidden" aria-label="Abrir o roteiro em outra janela" title="Roteiro em outra janela" onClick={() => window.open(`/apresentar/${lesson.id}?visao=professor`, "roteiro", "width=720,height=860")} />
          <ToolButton size="md" icon={<Maximize />} className="max-sm:hidden" aria-label="Tela cheia" title="Tela cheia" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} />
          <Link href="/dashboard/ensino/planos" onClick={() => live && void setLiveStep(lesson.id, null).catch(() => null)} className={toolButton({ size: "md" })}>
            Encerrar
          </Link>
        </div>
        {move}
      </footer>
      {dark && (
        <button type="button" autoFocus onClick={() => setDark(false)} className="fixed inset-0 z-50 cursor-pointer bg-black" aria-label="Tela apagada. Toque para voltar." />
      )}
    </main>
  );
}

function ClassLink({ slug, live, changed, canGoLive, onLive }: { slug: string | null; live: boolean; changed: boolean; canGoLive: boolean; onLive: () => void }) {
  if (!slug) return <p className="text-lg">Publique a aula em Planos e aulas para a turma abrir no celular.</p>;
  const url = `${window.location.origin}/aula/${slug}`;
  const grid = qrMatrix(url);
  return (
    <div className="space-y-5">
      <svg viewBox={`-4 -4 ${grid.length + 8} ${grid.length + 8}`} role="img" aria-label="QR code da aula" className="w-full bg-white" shapeRendering="crispEdges">
        <path d={qrPath(grid)} fill="#000" />
      </svg>
      <p className="break-all text-base font-semibold">{url}</p>
      {canGoLive && (
        <div>
          <ToolButton size="md" variant={live ? undefined : "primary"} icon={<Radio />} disabled={changed && !live} onClick={onLive} className="w-full">
            {live ? "Parar de transmitir a parte" : "Deixar a turma acompanhar"}
          </ToolButton>
          <p className="mt-2 text-sm">{changed ? "A aula mudou depois de publicada. Publique as mudanças para o telão e a turma ficarem iguais." : live ? "O celular de quem toca em “Acompanhar” muda de parte junto com o telão, em até 7 segundos." : "Quem tocar em “Acompanhar” muda de parte junto com o telão. Ninguém é identificado."}</p>
        </div>
      )}
    </div>
  );
}
