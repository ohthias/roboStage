"use client";

import { useEffect, useReducer, useRef, useState, type ComponentType } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FlaskConical,
  KanbanSquare,
  Lightbulb,
  NotebookPen,
  Pause,
  Play,
  Puzzle,
  Search,
  Timer,
  Users,
} from "lucide-react";
import { useReducedMotion } from "@/components/stage/core/Motion";

/* ------------------------------------------------------------------ */
/*  AuthTips — dicas de uso que trocam sozinhas na vitrine do login.   */
/*                                                                     */
/*  - Troca a cada DURATION ms; pausa com o mouse ou o foco em cima,   */
/*    com a aba escondida e quando a coluna não está na tela (celular).*/
/*  - Botão de pausar (WCAG 2.2.2) e setas para ir e voltar.           */
/*  - Todas as dicas ficam empilhadas na mesma célula do grid: o card  */
/*    tem a altura da maior e não pula quando o texto muda.            */
/*  - O leitor de tela só anuncia a troca feita pela pessoa.           */
/* ------------------------------------------------------------------ */

type Tip = {
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  tool: string;
  title: string;
  text: string;
  where: string;
};

const TIPS: Tip[] = [
  {
    icon: Users,
    tool: "Equipe",
    title: "Comece criando a sua equipe",
    text: "Crie a equipe no dashboard e convide os membros. Treinos, quadros e documentos passam a ser de todo mundo.",
    where: "Dashboard › Equipe",
  },
  {
    icon: ClipboardCheck,
    tool: "Pontuação",
    title: "Pontue cada round de treino",
    text: "Marque as missões na calculadora da temporada e veja o total na hora, sem conta de cabeça na beira da mesa.",
    where: "Sua liga › Pontuação",
  },
  {
    icon: Timer,
    tool: "Timers",
    title: "Treine com o tempo oficial",
    text: "Use o timer da competição nos treinos. Assim a equipe se acostuma com o ritmo real da partida.",
    where: "Sua liga › Timers",
  },
  {
    icon: FlaskConical,
    tool: "LabTest",
    title: "Mudou o robô? Teste antes de confiar",
    text: "Crie um teste, rode várias execuções e compare os resultados para saber se o ajuste melhorou de verdade.",
    where: "Dashboard › LabTest",
  },
  {
    icon: Puzzle,
    tool: "QuickBrick",
    title: "Planeje a estratégia de mesa",
    text: "Monte a tabela de missões, a estratégia e o mapa de saídas antes de ir para a mesa.",
    where: "Sua liga › QuickBrick",
  },
  {
    icon: NotebookPen,
    tool: "Diário",
    title: "Registre cada encontro",
    text: "Anote no Diário o que foi feito, o que deu errado e o próximo passo. Na hora da apresentação, a história já está contada.",
    where: "Dashboard › Diário",
  },
  {
    icon: BookOpen,
    tool: "Documentos",
    title: "Documentação em um lugar só",
    text: "Escreva o caderno de engenharia e os relatórios nos Documentos e organize tudo em pastas.",
    where: "Dashboard › Documentos",
  },
  {
    icon: KanbanSquare,
    tool: "Kanban",
    title: "Divida o trabalho da semana",
    text: "Crie um quadro com as tarefas da equipe e mova os cartões conforme o trabalho anda.",
    where: "Dashboard › Kanban",
  },
  {
    icon: CalendarDays,
    tool: "Calendário",
    title: "Não perca nenhum prazo",
    text: "Coloque treinos, entregas e a data do torneio no calendário para a equipe enxergar o caminho até lá.",
    where: "Dashboard › Calendário",
  },
  {
    icon: Search,
    tool: "Scouting FTC",
    title: "Conheça as alianças antes do evento",
    text: "Consulte times e eventos da FTC e compare desempenhos para escolher com quem jogar.",
    where: "FTC › Scouting",
  },
];

const DURATION = 7000;
const TICK = 100;

type State = { index: number; elapsed: number; announce: boolean };
type Action = { type: "tick" } | { type: "go"; to: number };

/** Redutor puro: o StrictMode pode rodá-lo duas vezes sem pular dica. */
function reducer(state: State, action: Action): State {
  if (action.type === "go") {
    return { index: (action.to + TIPS.length) % TIPS.length, elapsed: 0, announce: true };
  }
  const elapsed = state.elapsed + TICK;
  if (elapsed < DURATION) return { ...state, elapsed };
  return { index: (state.index + 1) % TIPS.length, elapsed: 0, announce: false };
}

export function AuthTips() {
  const [{ index, elapsed, announce }, dispatch] = useReducer(reducer, {
    index: 0,
    elapsed: 0,
    announce: false,
  });
  const [paused, setPaused] = useState(false); // botão de pausa
  const [hovered, setHovered] = useState(false); // mouse ou foco dentro
  const rootRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const running = !paused && !hovered;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const el = rootRef.current;
      // Coluna escondida (celular) ou aba em segundo plano: não conta tempo.
      if (document.hidden || !el || el.offsetParent === null) return;
      dispatch({ type: "tick" });
    }, TICK);
    return () => window.clearInterval(id);
  }, [running]);

  const go = (to: number) => dispatch({ type: "go", to });

  const progress = Math.min(1, elapsed / DURATION);

  return (
    <div
      ref={rootRef}
      className="mt-9 max-w-lg"
      role="region"
      aria-roledescription="carrossel"
      aria-label="Dicas de como usar o RoboStage"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovered(false);
      }}
    >
      <div className="stage-corner-lg overflow-hidden border-2 border-[color:var(--stage-outline)] bg-base-100 text-base-content stage-shadow-lg">
        {/* cabeçalho */}
        <div className="flex items-center justify-between gap-3 border-b border-base-300 px-5 py-3">
          <span className="stage-kicker inline-flex items-center gap-2 text-base-content/55">
            <Lightbulb size={14} aria-hidden={true} className="text-accent" />
            Dica {index + 1}/{TIPS.length}
          </span>
          <div className="flex items-center gap-1">
            <CtrlButton label="Dica anterior" onClick={() => go(index - 1)}>
              <ChevronLeft size={16} aria-hidden={true} />
            </CtrlButton>
            <CtrlButton
              label={paused ? "Retomar troca automática" : "Pausar troca automática"}
              onClick={() => setPaused((p) => !p)}
              pressed={paused}
            >
              {paused ? <Play size={14} aria-hidden={true} /> : <Pause size={14} aria-hidden={true} />}
            </CtrlButton>
            <CtrlButton label="Próxima dica" onClick={() => go(index + 1)}>
              <ChevronRight size={16} aria-hidden={true} />
            </CtrlButton>
          </div>
        </div>

        {/* dicas empilhadas na mesma célula */}
        <div className="grid px-5 pb-5 pt-5" aria-live={announce ? "polite" : "off"} aria-atomic="true">
          {TIPS.map((tip, i) => {
            const active = i === index;
            const Icon = tip.icon;
            return (
              <div
                key={tip.title}
                className={`col-start-1 row-start-1 ${
                  active ? "visible" : "invisible"
                } ${active && !reduce ? "animate-rise" : ""}`}
                aria-hidden={!active}
                role="group"
                aria-roledescription="dica"
                aria-label={`${i + 1} de ${TIPS.length}`}
              >
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center stage-corner-sm bg-primary text-primary-content">
                    <Icon size={20} aria-hidden={true} />
                  </span>
                  <div className="min-w-0">
                    <p className="stage-label text-primary">{tip.tool}</p>
                    <h2 className="mt-1 text-lg font-black leading-snug tracking-tight">{tip.title}</h2>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-base-content/70">{tip.text}</p>
                <p className="mt-4 inline-flex rounded-md bg-base-200 px-2 py-1 font-mono text-[11px] text-base-content/60">
                  {tip.where}
                </p>
              </div>
            );
          })}
        </div>

        {/* marcadores + tempo da dica atual */}
        <div className="flex items-center gap-1.5 px-5 pb-4">
          {TIPS.map((tip, i) => (
            <button
              key={tip.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Ir para a dica ${i + 1}: ${tip.title}`}
              aria-current={i === index ? "true" : undefined}
              className="group relative h-4 flex-1 cursor-pointer"
            >
              <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-base-300 transition-colors group-hover:bg-base-content/25">
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{
                    width: i < index ? "100%" : i === index ? `${progress * 100}%` : "0%",
                    transition: i === index && elapsed > 0 ? `width ${TICK}ms linear` : "none",
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CtrlButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className="flex size-8 cursor-pointer items-center justify-center rounded-md text-base-content/60 transition-colors hover:bg-base-200 hover:text-base-content focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
    >
      {children}
    </button>
  );
}
