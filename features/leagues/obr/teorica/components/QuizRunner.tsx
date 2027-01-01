"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Flag,
  GraduationCap,
  History,
  Lightbulb,
  ListRestart,
  Play,
  RotateCcw,
  Timer,
  X,
} from "lucide-react";

import {
  Button,
  ButtonLink,
  Callout,
  Chip,
  ChunkyProgress,
  CountUp,
  Kbd,
  Starburst,
  StickerTag,
  confetti,
  cn,
  toneSoft,
  useConfirm,
  type Tone,
} from "@robostage/stageui";
import { NIVEIS, formatDuracao, nivelById, type NivelId } from "../lib/teorica";
import { listarTentativas, registrarTentativa } from "../actions";
import { simuladoById, simuladosDoNivel } from "../lib/teorica-simulados";
import { DIFICULDADES, TEMAS, questoesDoNivel, type Dificuldade, type Questao, type Tema } from "../lib/teorica-questoes";
import {
  corrigir,
  formatClock,
  assinarHistorico,
  lerHistoricoRaw,
  melhoresPorNivel,
  parseHistorico,
  montarTeste,
  salvarTentativa,
  temasAReforcar,
  tempoSimulado,
  veredito,
  type Modo,
  type Respostas,
  type Resultado,
  type Tentativa,
} from "../lib/teorica-quiz";
import { textLink } from "@/components/kit/TextLink";

const LETRAS = ["a", "b", "c", "d", "e"] as const;

const temaTone: Record<Tema, Tone> = {
  Robótica: "primary",
  Programação: "secondary",
  Matemática: "accent",
  Ciências: "success",
  Linguagens: "info",
};

function pctTone(pct: number): Tone {
  return pct >= 70 ? "success" : pct >= 50 ? "warning" : "primary";
}

type Fase = "setup" | "run" | "result";

/** Testes de conhecimento: escolhe nível e modo, responde e vê a correção. */
export default function QuizRunner({ initialNivel, initialSimulado }: { initialNivel?: NivelId; initialSimulado?: string }) {
  const confirm = useConfirm();

  const [fase, setFase] = useState<Fase>("setup");
  const [nivel, setNivel] = useState<NivelId>(initialNivel ?? 3);
  const [modo, setModo] = useState<Modo>(initialSimulado ? "simulado" : "treino");
  /** Simulado pronto escolhido; null = sorteado do banco. */
  const [simulado, setSimulado] = useState<string | null>(initialSimulado ?? null);
  const [dificuldade, setDificuldade] = useState<Dificuldade | null>(null);
  const [temas, setTemas] = useState<Tema[]>([]);

  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [idx, setIdx] = useState(0);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [deadline, setDeadline] = useState<number | null>(null);
  const [inicio, setInicio] = useState(0);
  const [agora, setAgora] = useState(() => Date.now());
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [tempoGasto, setTempoGasto] = useState<number | undefined>();
  const topRef = useRef<HTMLDivElement>(null);

  // Histórico no localStorage: o servidor e o 1º render veem lista vazia.
  const historicoRaw = useSyncExternalStore(assinarHistorico, lerHistoricoRaw, () => "[]");
  // Com login, vale o da conta. `undefined` = ainda não sabemos.
  const [daConta, setDaConta] = useState<Tentativa[] | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    listarTentativas()
      .then((l) => vivo && setDaConta(l))
      .catch(() => vivo && setDaConta(null));
    return () => {
      vivo = false;
    };
  }, []);
  const historico = useMemo(() => daConta ?? parseHistorico(historicoRaw), [daConta, historicoRaw]);
  const fixas = modo === "simulado" ? simuladoById(simulado)?.questoes : undefined;

  const melhores = useMemo(() => melhoresPorNivel(historico), [historico]);
  const doNivel = useMemo(() => questoesDoNivel(nivel), [nivel]);
  const temasDoNivel = useMemo(() => TEMAS.filter((t) => doNivel.some((q) => q.tema === t)), [doNivel]);

  const previa = useMemo(
    () => montarTeste({ nivel, modo, temas, dificuldade, fixas, seed: 1 }).length,
    [nivel, modo, temas, dificuldade, fixas],
  );

  const escolherNivel = (n: NivelId) => {
    setNivel(n);
    setTemas([]);
    setSimulado(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("nivel", String(n));
      window.history.replaceState(null, "", url);
    } catch {
      /* sem URL: segue */
    }
  };

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const comecar = useCallback(
    (somente?: string[]) => {
      const qs = montarTeste({ nivel, modo, temas, dificuldade, fixas, somente, seed: Date.now() % 2147483647 });
      if (!qs.length) return;
      setQuestoes(qs);
      setIdx(0);
      setRespostas({});
      setResultado(null);
      setTempoGasto(undefined);
      const now = Date.now();
      setInicio(now);
      setAgora(now);
      setDeadline(modo === "simulado" ? now + tempoSimulado(nivel, qs.length) * 1000 : null);
      setFase("run");
      requestAnimationFrame(scrollTop);
    },
    [nivel, modo, temas, dificuldade, fixas],
  );

  const finalizar = useCallback(() => {
    const r = corrigir(questoes, respostas);
    const gasto = Math.round((Date.now() - inicio) / 1000);
    setResultado(r);
    setTempoGasto(modo === "simulado" ? gasto : undefined);
    const tempo = modo === "simulado" ? gasto : undefined;
    const usado = fixas?.length === questoes.length ? simulado : null;
    const local = () => salvarTentativa({ nivel, modo, acertos: r.acertos, total: r.total, pct: r.pct, data: new Date().toISOString(), tempo, simulado: usado });
    if (daConta) {
      // na ordem original das alternativas: o servidor corrige de novo
      const enviadas = Object.fromEntries(
        questoes.map((q) => {
          const marcada = respostas[q.id];
          return [q.id, marcada === undefined ? null : (q.ordem?.[marcada] ?? marcada)];
        }),
      );
      registrarTentativa({ nivel, modo, simulado: usado, respostas: enviadas, segundos: tempo })
        .then((res) => (res.ok ? setDaConta(res.data) : local()))
        .catch(local);
    } else local();
    setDeadline(null);
    setFase("result");
    requestAnimationFrame(() => {
      scrollTop();
      if (r.pct >= 70) confetti(undefined, 90);
    });
  }, [questoes, respostas, inicio, modo, nivel, daConta, fixas, simulado]);

  /* ------------------------------------------------------- relógio */
  // O relógio entrega a prova sozinho quando o tempo acaba.
  const finalizarRef = useRef(finalizar);
  useEffect(() => {
    finalizarRef.current = finalizar;
  }, [finalizar]);
  useEffect(() => {
    if (fase !== "run" || deadline === null) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setAgora(now);
      if (now >= deadline) {
        window.clearInterval(id);
        finalizarRef.current();
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [fase, deadline]);

  const restante = deadline === null ? null : Math.max(0, Math.ceil((deadline - agora) / 1000));

  /* ------------------------------------------------------ respostas */
  const atual = questoes[idx];
  const treino = modo === "treino";
  const conferida = treino && atual ? respostas[atual.id] !== undefined : false;
  const ultima = idx === questoes.length - 1;
  const respondidas = questoes.filter((q) => respostas[q.id] !== undefined).length;

  const responder = useCallback(
    (op: number) => {
      if (!atual) return;
      if (treino && respostas[atual.id] !== undefined) return; // treino: trava após conferir
      setRespostas((r) => ({ ...r, [atual.id]: op }));
    },
    [atual, treino, respostas],
  );

  const entregar = useCallback(async () => {
    const brancos = questoes.length - respondidas;
    if (!treino && brancos > 0) {
      const ok = await confirm({
        title: "Entregar com questões em branco?",
        message: `${brancos} ${brancos === 1 ? "questão está" : "questões estão"} sem resposta e ${brancos === 1 ? "conta" : "contam"} como erro.`,
        confirmLabel: "Entregar assim",
        cancelLabel: "Voltar à prova",
        intent: "warning",
      });
      if (!ok) return;
    }
    finalizar();
  }, [questoes.length, respondidas, treino, confirm, finalizar]);

  const avancar = useCallback(() => {
    if (ultima) void entregar();
    else setIdx((i) => i + 1);
  }, [ultima, entregar]);

  const sair = async () => {
    const ok = await confirm({
      title: "Sair do teste?",
      message: "As respostas desta tentativa não serão salvas.",
      confirmLabel: "Sair",
      cancelLabel: "Continuar",
      intent: "danger",
    });
    if (ok) {
      setDeadline(null);
      setFase("setup");
    }
  };

  /* ------------------------------------------------------- teclado */
  useEffect(() => {
    if (fase !== "run") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      const byLetter = LETRAS.indexOf(k as (typeof LETRAS)[number]);
      const byNumber = ["1", "2", "3", "4", "5"].indexOf(k);
      const op = byLetter >= 0 ? byLetter : byNumber;
      if (op >= 0) {
        e.preventDefault();
        responder(op);
      } else if (k === "enter" && (!treino || conferida)) {
        e.preventDefault();
        avancar();
      } else if (!treino && k === "arrowright" && !ultima) setIdx((i) => i + 1);
      else if (!treino && k === "arrowleft" && idx > 0) setIdx((i) => i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fase, responder, avancar, treino, conferida, ultima, idx]);

  /* ========================================================= RENDER */
  return (
    <div ref={topRef} className="scroll-mt-24">
      {fase === "setup" && (
        <Setup
          nivel={nivel}
          onNivel={escolherNivel}
          modo={modo}
          onModo={setModo}
          temas={temas}
          temasDoNivel={temasDoNivel}
          doNivel={doNivel}
          onTemas={setTemas}
          simulado={simulado}
          onSimulado={setSimulado}
          dificuldade={dificuldade}
          onDificuldade={setDificuldade}
          naConta={Boolean(daConta)}
          previa={previa}
          melhores={melhores}
          historico={historico}
          onStart={() => comecar()}
        />
      )}

      {fase === "run" && atual && (
        <div className="grid gap-6 lg:grid-cols-[1fr_17rem] lg:items-start">
          <div className="min-w-0">
            {/* barra superior */}
            <div className="stage-paper flex flex-wrap items-center gap-x-5 gap-y-3 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 px-5 py-4">
              <StickerTag tone={treino ? "accent" : "ink"} size="sm" rotate={-2}>
                Nível {nivel} · {treino ? "Treino" : "Simulado"}
              </StickerTag>
              <ChunkyProgress
                className="min-w-40 flex-1"
                value={treino ? idx + (conferida ? 1 : 0) : respondidas}
                max={questoes.length}
                tone="secondary"
                showValue={false}
                label={`Questão ${idx + 1} de ${questoes.length}`}
              />
              {restante !== null && (
                <span
                  className={cn(
                    "stage-display flex items-center gap-1.5 font-mono text-xl tabular-nums",
                    restante <= 60 ? "animate-pulse text-primary" : "text-base-content",
                  )}
                  role="timer"
                  aria-label={`Tempo restante ${formatClock(restante)}`}
                >
                  <Timer size={18} aria-hidden /> {formatClock(restante)}
                </span>
              )}
              <Button tone="ghost" size="sm" shape="rounded" onClick={sair} iconLeft={<X size={15} />}>
                Sair
              </Button>
            </div>

            <QuestaoCard
              key={atual.id}
              q={atual}
              numero={idx + 1}
              resposta={respostas[atual.id]}
              revelar={conferida}
              onResponder={responder}
            />

            {/* navegação */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {!treino && (
                <Button tone="outline" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)} iconLeft={<ArrowLeft size={16} />}>
                  Anterior
                </Button>
              )}
              <div className="flex-1" />
              {!treino && !ultima && (
                <Button tone="outline" onClick={() => setIdx((i) => i + 1)} iconRight={<ArrowRight size={16} />}>
                  Próxima
                </Button>
              )}
              {treino ? (
                <Button
                  disabled={!conferida}
                  onClick={avancar}
                  iconRight={ultima ? <Flag size={16} /> : <ArrowRight size={16} />}
                >
                  {ultima ? "Ver resultado" : "Próxima questão"}
                </Button>
              ) : (
                <Button tone={ultima ? "primary" : "ink"} onClick={() => void entregar()} iconRight={<Flag size={16} />}>
                  Entregar prova
                </Button>
              )}
            </div>
            <p className="mt-4 hidden text-xs text-base-content/45 sm:block">
              Atalhos: <Kbd>A</Kbd>–<Kbd>E</Kbd> escolhem a alternativa, <Kbd>Enter</Kbd> avança
              {!treino && (
                <>
                  , <Kbd>←</Kbd> <Kbd>→</Kbd> trocam de questão
                </>
              )}
              .
            </p>
          </div>

          {/* mapa de questões */}
          <aside className="stage-paper rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 lg:sticky lg:top-24">
            <p className="stage-label text-base-content/55">Questões</p>
            <ol className="mt-3 grid grid-cols-6 gap-1.5 lg:grid-cols-5">
              {questoes.map((q, i) => {
                const r = respostas[q.id];
                const status =
                  r === undefined ? "vazia" : treino ? (r === q.correta ? "certa" : "errada") : "respondida";
                const navegavel = !treino || i <= idx;
                return (
                  <li key={q.id}>
                    <button
                      type="button"
                      disabled={!navegavel}
                      onClick={() => setIdx(i)}
                      aria-label={`Questão ${i + 1}${status === "vazia" ? ", sem resposta" : ""}`}
                      aria-current={i === idx ? "step" : undefined}
                      className={cn(
                        "grid aspect-square w-full place-items-center rounded-tl-md rounded-br-md border font-mono text-xs font-bold transition-colors disabled:opacity-35",
                        status === "vazia" && "border-base-300 bg-base-100 text-base-content/60",
                        status === "respondida" && "border-transparent bg-secondary text-secondary-content",
                        status === "certa" && "border-transparent bg-success text-success-content",
                        status === "errada" && "border-transparent bg-primary text-primary-content",
                        i === idx && "outline-2 outline-offset-2 outline-base-content",
                      )}
                    >
                      {i + 1}
                    </button>
                  </li>
                );
              })}
            </ol>
            <dl className="mt-5 space-y-1.5 border-t border-dashed border-base-300 pt-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-base-content/55">Respondidas</dt>
                <dd className="font-mono font-bold">
                  {respondidas}/{questoes.length}
                </dd>
              </div>
              {treino && (
                <div className="flex justify-between">
                  <dt className="text-base-content/55">Acertos até agora</dt>
                  <dd className="font-mono font-bold text-success">
                    {questoes.filter((q) => respostas[q.id] === q.correta).length}
                  </dd>
                </div>
              )}
              {deadline !== null && (
                <div className="flex justify-between">
                  <dt className="text-base-content/55">Tempo total</dt>
                  <dd className="font-mono font-bold">{formatClock(tempoSimulado(nivel, questoes.length))}</dd>
                </div>
              )}
            </dl>
          </aside>
        </div>
      )}

      {fase === "result" && resultado && (
        <ResultadoView
          resultado={resultado}
          questoes={questoes}
          respostas={respostas}
          nivel={nivel}
          modo={modo}
          tempo={tempoGasto}
          onRefazer={() => comecar()}
          onRefazerErradas={() => comecar(resultado.erradas)}
          onTrocar={() => setFase("setup")}
        />
      )}
    </div>
  );
}

/* ================================================================ SETUP */

function Setup({
  nivel,
  onNivel,
  modo,
  onModo,
  temas,
  temasDoNivel,
  doNivel,
  onTemas,
  simulado,
  onSimulado,
  dificuldade,
  onDificuldade,
  naConta,
  previa,
  melhores,
  historico,
  onStart,
}: {
  nivel: NivelId;
  onNivel: (n: NivelId) => void;
  modo: Modo;
  onModo: (m: Modo) => void;
  temas: Tema[];
  temasDoNivel: Tema[];
  doNivel: Questao[];
  onTemas: (t: Tema[]) => void;
  simulado: string | null;
  onSimulado: (id: string | null) => void;
  dificuldade: Dificuldade | null;
  onDificuldade: (d: Dificuldade | null) => void;
  naConta: boolean;
  previa: number;
  melhores: Partial<Record<NivelId, number>>;
  historico: Tentativa[];
  onStart: () => void;
}) {
  const n = nivelById(nivel);
  const segundos = tempoSimulado(nivel, previa);
  const fraco = temasAReforcar(historico, nivel).find((t) => t.total >= 5 && t.pct < 80);
  const reforcar = fraco && temasDoNivel.includes(fraco.tema) ? fraco : null;
  const toggleTema = (t: Tema) => onTemas(temas.includes(t) ? temas.filter((x) => x !== t) : [...temas, t]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_19rem] lg:items-start">
      <div className="min-w-0 space-y-10">
        {/* 1 · nível */}
        <fieldset>
          <legend className="flex items-baseline gap-3">
            <span className="font-mono text-xs text-base-content/40">01</span>
            <span className="text-xl font-black tracking-tight">Escolha o nível</span>
          </legend>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {NIVEIS.map((lvl) => {
              const active = lvl.id === nivel;
              const best = melhores[lvl.id];
              return (
                <button
                  key={lvl.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onNivel(lvl.id)}
                  className={cn(
                    "stage-paper group relative flex min-w-0 items-center gap-3 rounded-tl-xl rounded-br-xl border p-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    active
                      ? "-translate-y-0.5 border-base-content bg-base-100 shadow-[4px_4px_0_0_var(--stage-shadow)]"
                      : "border-base-300 bg-base-100 hover:border-base-content/40",
                  )}
                >
                  <span
                    className={cn(
                      "stage-display grid size-11 shrink-0 place-items-center rounded-tl-lg rounded-br-lg text-xl transition-colors",
                      active ? "bg-primary text-primary-content" : toneSoft.ink,
                    )}
                  >
                    {lvl.id}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">Nível {lvl.id}</span>
                    <span className="block truncate text-[11px] text-base-content/55">
                      {lvl.publico.replace(" do Ensino Fundamental", " · EF").replace(" (qualquer ano)", "")}
                    </span>
                  </span>
                  {best !== undefined && (
                    <span className={cn("absolute -right-2 -top-2 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold", toneSoftFill(pctTone(best)))}>
                      {best}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 2 · modo */}
        <fieldset>
          <legend className="flex items-baseline gap-3">
            <span className="font-mono text-xs text-base-content/40">02</span>
            <span className="text-xl font-black tracking-tight">Como você quer treinar?</span>
          </legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Modo do teste">
            {(
              [
                {
                  value: "treino",
                  icon: Lightbulb,
                  title: "Treino",
                  text: "Correção na hora e explicação de cada questão. Sem relógio.",
                  tone: "accent",
                },
                {
                  value: "simulado",
                  icon: Timer,
                  title: "Simulado",
                  text: `Até ${n.questoes} questões no ritmo da prova oficial (${formatDuracao(n.duracaoMin)} para ${n.questoes}). Resultado só no fim.`,
                  tone: "secondary",
                },
              ] as const
            ).map(({ value, icon: Icon, title, text, tone }) => {
              const active = modo === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onModo(value)}
                  className={cn(
                    "stage-paper group flex gap-4 rounded-tl-2xl rounded-br-2xl border p-5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    active
                      ? "-translate-y-0.5 border-base-content bg-base-100 shadow-[4px_4px_0_0_var(--stage-shadow)]"
                      : "border-base-300 bg-base-100 hover:border-base-content/40",
                  )}
                >
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-tl-lg rounded-br-lg", active ? toneSoftFill(tone) : toneSoft[tone])}>
                    <Icon size={20} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-black">
                      {title}
                      {active && <Check size={16} className="text-success" aria-hidden />}
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-base-content/60">{text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 3 · temas (treino) */}
        {modo === "treino" && (
          <fieldset>
            <legend className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-base-content/40">03</span>
              <span className="text-xl font-black tracking-tight">Temas</span>
              <span className="text-sm text-base-content/50">opcional</span>
            </legend>
            <div className="mt-4 flex flex-wrap gap-2">
              <Chip active={temas.length === 0} tone="ink" onClick={() => onTemas([])}>
                Todos · {doNivel.length}
              </Chip>
              {temasDoNivel.map((t) => (
                <Chip key={t} active={temas.includes(t)} tone={temaTone[t]} onClick={() => toggleTema(t)}>
                  {t} · {doNivel.filter((q) => q.tema === t).length}
                </Chip>
              ))}
            </div>
            <p className="mt-5 text-sm font-bold">Dificuldade</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip active={dificuldade === null} tone="ink" onClick={() => onDificuldade(null)}>
                Todas
              </Chip>
              {DIFICULDADES.map((d) => (
                <Chip key={d.id} active={dificuldade === d.id} tone="secondary" onClick={() => onDificuldade(d.id)}>
                  {d.label}
                </Chip>
              ))}
            </div>
            {reforcar && (
              <p className="mt-4 text-sm text-base-content/70">
                Pelo seu histórico, vale reforçar <b className="text-base-content">{reforcar.tema}</b> ({reforcar.pct}% de acerto neste nível).{" "}
                <button type="button" className={textLink("inline", "font-bold text-secondary")} onClick={() => onTemas([reforcar.tema])}>
                  Treinar só este tema
                </button>
              </p>
            )}
          </fieldset>
        )}
        {modo === "simulado" && (
          <fieldset>
            <legend className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-base-content/40">03</span>
              <span className="text-xl font-black tracking-tight">Qual prova?</span>
            </legend>
            <div className="mt-4 flex flex-wrap gap-2">
              <Chip active={simulado === null} tone="ink" onClick={() => onSimulado(null)}>
                Sorteada
              </Chip>
              {simuladosDoNivel(nivel).map((s) => (
                <Chip key={s.id} active={simulado === s.id} tone="secondary" onClick={() => onSimulado(s.id)}>
                  {s.titulo}
                </Chip>
              ))}
            </div>
            <p className="mt-3 text-sm text-base-content/60">
              {simulado ? "Prova pronta: as mesmas questões para todo mundo, na mesma quantidade por tema. Boa para fazer com a turma." : "As questões mudam a cada tentativa."}
            </p>
          </fieldset>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t-2 border-base-content pt-6">
          <Button size="lg" onClick={onStart} disabled={previa === 0} iconLeft={<Play size={19} />}>
            Começar {modo === "treino" ? "treino" : "simulado"}
          </Button>
          <p className="font-mono text-xs text-base-content/55">
            Nível {nivel} · {previa} {previa === 1 ? "questão" : "questões"}
            {modo === "simulado" && ` · ${formatClock(segundos)} de prova`}
          </p>
        </div>
      </div>

      {/* lateral */}
      <aside className="space-y-5 lg:sticky lg:top-24">
        <div className="stage-paper rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5">
          <p className="stage-label flex items-center gap-2 text-base-content/55">
            <History size={14} /> Suas últimas tentativas
          </p>
          {historico.length === 0 ? (
            <p className="mt-3 text-sm text-base-content/55">
              Nenhuma ainda. O resultado de cada teste fica salvo {naConta ? "na sua conta" : "neste navegador"}.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-base-300">
              {historico.slice(0, 5).map((t) => (
                <li key={t.data} className="flex items-center gap-3 py-2.5">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-tl-md rounded-br-md font-mono text-xs font-bold", toneSoftFill(pctTone(t.pct)))}>
                    {t.total ? t.pct : "–"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">
                      Nível {t.nivel} · {t.modo === "treino" ? "Treino" : "Simulado"}
                    </span>
                    <span className="block text-[11px] text-base-content/50">
                      {t.total ? `${t.acertos}/${t.total} acertos · ` : ""}
                      {new Date(t.data).toLocaleDateString("pt-BR")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Callout type="info" title="Sobre as questões">
          <p>
            São questões autorais do RoboStage, escritas a partir do Manual de Estudos 2025, no formato da prova. Para as
            provas oficiais, use{" "}
            <Link href={`/obr/teorica/provas?nivel=${nivel}`} className="font-bold text-secondary underline">
              Provas & gabaritos
            </Link>
            .
          </p>
        </Callout>
      </aside>
    </div>
  );
}

/** Fundo cheio leve (sem o efeito de hover do `toneSoft`). */
function toneSoftFill(tone: Tone) {
  return {
    primary: "bg-primary text-primary-content",
    secondary: "bg-secondary text-secondary-content",
    accent: "bg-accent text-accent-content",
    info: "bg-info text-info-content",
    success: "bg-success text-success-content",
    warning: "bg-warning text-warning-content",
    neutral: "bg-neutral text-neutral-content",
    ink: "bg-base-content text-base-100",
    paper: "bg-base-100 text-base-content",
  }[tone];
}

/* ============================================================== QUESTÃO */

function QuestaoCard({
  q,
  numero,
  resposta,
  revelar,
  onResponder,
}: {
  q: Questao;
  numero: number;
  resposta: number | undefined;
  /** Treino depois de responder: mostra certa/errada e a explicação. */
  revelar: boolean;
  onResponder: (op: number) => void;
}) {
  const acertou = resposta === q.correta;
  return (
    <article className="stage-paper mt-5 overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--stage-shadow)]">
      <header className="flex items-center justify-between gap-3 border-b border-base-300 bg-base-200/60 px-6 py-3 sm:px-8">
        <span className="stage-kicker text-base-content/60">QUESTÃO {String(numero).padStart(2, "0")}</span>
        <span className={cn("rounded-tl-md rounded-br-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider", toneSoftFill(temaTone[q.tema]))}>
          {q.tema}
        </span>
      </header>

      <div className="p-6 sm:p-8">
        <p className="text-lg font-semibold leading-relaxed sm:text-xl">{q.enunciado}</p>
        {q.codigo && (
          <pre tabIndex={0} className="stage-night mt-5 overflow-x-auto rounded-tl-xl rounded-br-xl p-5 font-mono text-sm leading-6">
            <code>{q.codigo}</code>
          </pre>
        )}

        <ol className="mt-6 space-y-2.5" aria-label="Alternativas">
          {q.opcoes.map((op, i) => {
            const escolhida = resposta === i;
            const certa = revelar && i === q.correta;
            const errada = revelar && escolhida && !acertou;
            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => onResponder(i)}
                  disabled={revelar}
                  aria-pressed={escolhida}
                  className={cn(
                    "group flex w-full items-center gap-4 rounded-tl-xl rounded-br-xl border-2 px-4 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default",
                    !revelar && !escolhida && "border-base-300 bg-base-100 hover:-translate-y-px hover:border-base-content/50",
                    !revelar && escolhida && "border-secondary bg-secondary/10",
                    certa && "border-success bg-success/10",
                    errada && "border-primary bg-primary/10",
                    revelar && !certa && !errada && "border-base-300 opacity-55",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full border-2 font-mono text-sm font-bold transition-colors",
                      !revelar && !escolhida && "border-base-300 text-base-content/60 group-hover:border-base-content/50",
                      !revelar && escolhida && "border-secondary bg-secondary text-secondary-content",
                      certa && "border-success bg-success text-success-content",
                      errada && "border-primary bg-primary text-primary-content",
                      revelar && !certa && !errada && "border-base-300 text-base-content/40",
                    )}
                  >
                    {certa ? <Check size={16} /> : errada ? <X size={16} /> : LETRAS[i]}
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] leading-snug">{op}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {revelar && (
          <div aria-live="polite" className="mt-6">
            <Callout type={acertou ? "success" : "danger"} title={acertou ? "Certa!" : `Resposta certa: ${LETRAS[q.correta]})`}>
              <p>{q.explicacao}</p>
            </Callout>
          </div>
        )}
      </div>
    </article>
  );
}

/* ============================================================ RESULTADO */

function ResultadoView({
  resultado: r,
  questoes,
  respostas,
  nivel,
  modo,
  tempo,
  onRefazer,
  onRefazerErradas,
  onTrocar,
}: {
  resultado: Resultado;
  questoes: Questao[];
  respostas: Respostas;
  nivel: NivelId;
  modo: Modo;
  tempo?: number;
  onRefazer: () => void;
  onRefazerErradas: () => void;
  onTrocar: () => void;
}) {
  const tone = pctTone(r.pct);
  return (
    <div className="space-y-10">
      <section className="stage-paper relative overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--stage-shadow)]">
        <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr] md:items-center">
          <Starburst size={180} tone={tone} rotate={-8} className="mx-auto text-5xl">
            <span className={cn(tone === "warning" || tone === "accent" ? "text-base-content" : "text-base-100")}>{r.pct}%</span>
          </Starburst>
          <div className="min-w-0">
            <p className="stage-kicker text-base-content/50">
              / RESULTADO · NÍVEL {nivel} · {modo === "treino" ? "TREINO" : "SIMULADO"}
            </p>
            <h2 className="stage-display mt-2 text-4xl sm:text-5xl">{veredito(r.pct)}</h2>
            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: "Acertos", v: r.acertos, c: "text-success" },
                { l: "Erros", v: r.total - r.acertos - r.brancos, c: "text-primary" },
                { l: "Em branco", v: r.brancos, c: "text-base-content/60" },
              ].map(({ l, v, c }) => (
                <div key={l} className="rounded-tl-lg rounded-br-lg border border-base-300 bg-base-200/50 px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-base-content/50">{l}</dt>
                  <dd className={cn("stage-display text-2xl tabular-nums", c)}>
                    <CountUp value={v} duration={700} />
                  </dd>
                </div>
              ))}
              <div className="rounded-tl-lg rounded-br-lg border border-base-300 bg-base-200/50 px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-base-content/50">{tempo !== undefined ? "Tempo" : "Questões"}</dt>
                <dd className="stage-display text-2xl tabular-nums">{tempo !== undefined ? formatClock(tempo) : r.total}</dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={onRefazer} iconLeft={<RotateCcw size={16} />}>
                Refazer
              </Button>
              {r.erradas.length > 0 && (
                <Button tone="ink" onClick={onRefazerErradas} iconLeft={<ListRestart size={16} />}>
                  Refazer as {r.erradas.length} erradas
                </Button>
              )}
              <Button tone="outline" onClick={onTrocar}>
                Trocar nível ou modo
              </Button>
            </div>
          </div>
        </div>

        <div className="border-t border-base-300 bg-base-200/40 px-6 py-6 sm:px-10">
          <p className="stage-label text-base-content/55">Por tema</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {r.porTema.map((t) => (
              <ChunkyProgress
                key={t.tema}
                value={t.acertos}
                max={t.total}
                tone={pctTone(Math.round((t.acertos / t.total) * 100))}
                label={`${t.tema} · ${t.acertos}/${t.total}`}
              />
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 className="text-2xl font-black tracking-tight">Correção</h3>
          <ButtonLink href={`/obr/teorica/provas?nivel=${nivel}`} tone="outline" size="sm" iconLeft={<GraduationCap size={15} />}>
            Provas oficiais do nível {nivel}
          </ButtonLink>
        </div>
        <ol className="mt-5 space-y-3">
          {questoes.map((q, i) => {
            const resp = respostas[q.id];
            const ok = resp === q.correta;
            return (
              <li key={q.id}>
                <details className="stage-paper group rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 open:shadow-[4px_4px_0_0_var(--stage-shadow)]">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full",
                        ok ? "bg-success text-success-content" : resp === undefined ? "bg-base-300 text-base-content/60" : "bg-primary text-primary-content",
                      )}
                      aria-label={ok ? "Certa" : resp === undefined ? "Em branco" : "Errada"}
                    >
                      {ok ? <Check size={15} /> : resp === undefined ? "–" : <X size={15} />}
                    </span>
                    <span className="font-mono text-xs text-base-content/45">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{q.enunciado}</span>
                    <ChevronDown size={16} className="shrink-0 text-base-content/45 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-3 border-t border-dashed border-base-300 px-4 py-4 text-sm leading-6">
                    <p className="font-semibold">{q.enunciado}</p>
                    {q.codigo && (
                      <pre tabIndex={0} className="stage-night overflow-x-auto rounded-tl-lg rounded-br-lg p-4 font-mono text-xs leading-5">
                        <code>{q.codigo}</code>
                      </pre>
                    )}
                    <p>
                      <span className="text-base-content/55">Sua resposta: </span>
                      {resp === undefined ? (
                        <em className="text-base-content/55">em branco</em>
                      ) : (
                        <strong className={ok ? "text-success" : "text-primary"}>
                          {LETRAS[resp]}) {q.opcoes[resp]}
                        </strong>
                      )}
                    </p>
                    {!ok && (
                      <p>
                        <span className="text-base-content/55">Resposta certa: </span>
                        <strong className="text-success">
                          {LETRAS[q.correta]}) {q.opcoes[q.correta]}
                        </strong>
                      </p>
                    )}
                    <p className="rounded-tl-lg rounded-br-lg bg-base-200/60 px-3 py-2 text-base-content/75">{q.explicacao}</p>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
