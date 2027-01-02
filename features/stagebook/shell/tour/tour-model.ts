/**
 * Tour do painel (driver.js). Sem dependências de servidor nem de DOM: decide
 * SE o tour aparece, em QUAL modo e monta os passos. O componente
 * `dashboard-tour.tsx` só filtra os passos visíveis e chama o driver.
 *
 * Dois públicos:
 * - "welcome": conta nova (acabou o onboarding e nunca viu o tour) → apresenta o painel.
 * - "novidades": quem já usava o RoboStage e entra pela primeira vez neste
 *   modelo de painel (bancada, perfil e funções, ferramentas à mão) → mostra
 *   o que mudou.
 * - "replay": aberto à mão em "Mais › Rever tour do painel".
 */
import { baseFunction, type ThreadKind } from "@/features/bench/lib/profile";
import { PERSONA_META } from "@/features/stagebook/lib/persona";
import { handTools, type NavContext } from "../nav-model";
import { describeTool } from "./tool-descriptions";

/**
 * Suba esta versão quando o painel mudar o bastante para valer um tour novo:
 * todo mundo com versão diferente vê o tour (em modo "novidades") uma vez.
 */
export const DASHBOARD_TOUR_VERSION = "2027.1-bancada";

/** Até quantos dias depois do onboarding a conta ainda conta como nova. */
export const NEW_ACCOUNT_WINDOW_DAYS = 14;

export type TourMode = "welcome" | "novidades" | "replay";

/** Seletor `[data-tour="…"]` de cada parte do painel (layout, barra e página inicial). */
export type TourTarget = "menu-button" | "space" | "mode" | "tools" | "search" | "alerts" | "footer" | "home" | "thread" | "organize";

export type TourStep = {
  id: string;
  /** Sem alvo = popover centralizado na tela. */
  target: TourTarget | null;
  title: string;
  /** HTML simples (o driver.js injeta como innerHTML): só texto escapado e <kbd>/<strong>. */
  description: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /**
   * Se o alvo não estiver na tela (celular: a barra fica no drawer), mostra o
   * passo centralizado em vez de pular. Usado nas ferramentas, que valem ler
   * em qualquer tela.
   */
  fallbackCentered?: boolean;
};

export const tourSelector = (target: TourTarget) => `[data-tour="${target}"]`;

/**
 * Decide se o tour abre sozinho. Null = já viu esta versão.
 * Conta nova = nunca viu nenhum tour e concluiu o onboarding há pouco.
 */
export function resolveTourMode(input: {
  seenVersion: string | null | undefined;
  onboardingCompletedAt: Date | string | null | undefined;
  now?: Date;
}): Exclude<TourMode, "replay"> | null {
  if (input.seenVersion === DASHBOARD_TOUR_VERSION) return null;
  if (input.seenVersion == null && input.onboardingCompletedAt) {
    const done = new Date(input.onboardingCompletedAt).getTime();
    const now = (input.now ?? new Date()).getTime();
    const windowMs = NEW_ACCOUNT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    if (Number.isFinite(done) && now - done <= windowMs) return "welcome";
  }
  return "novidades";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const THREAD: Record<ThreadKind, string> = {
  teste: "Do teste à conclusão, à tarefa e à página da equipe. Cada botão leva o que já existe para a próxima ferramenta, sem digitar de novo.",
  aula: "Do plano à prova, às entregas e à revisão. O tema em que a turma mais errou vira uma tarefa com um toque.",
  evento: "Da data ao quadro de tarefas, ao roteiro e ao placar. O quadro e o roteiro já nascem ligados ao evento.",
  liga: "A liga que você acompanha: regras, pontuador, o próximo evento e o seu projeto.",
};

export function buildTourSteps(input: {
  mode: TourMode;
  context: NavContext;
  userName?: string | null;
  /** Os passos da página inicial só fazem sentido em /dashboard. */
  onHome: boolean;
}): TourStep[] {
  const { mode, context, onHome } = input;
  const work = baseFunction(context.persona);
  const firstName = input.userName?.trim().split(/\s+/)[0];
  const isNew = mode === "welcome";
  const isNews = mode === "novidades";
  const tools = handTools(context).map((item) => {
    const what = describeTool(item);
    return `<li><strong>${escapeHtml(item.label)}</strong>${what ? `: ${escapeHtml(what)}` : ""}</li>`;
  });

  const steps: TourStep[] = [
    {
      id: "intro",
      target: null,
      title: isNew ? (firstName ? `Boas-vindas ao RoboStage, ${escapeHtml(firstName)}!` : "Boas-vindas ao RoboStage!") : isNews ? "O painel virou uma bancada" : "Tour do painel",
      description: isNew
        ? "Esta é a sua bancada: o que fazer hoje, o trabalho em andamento e as ferramentas que você usa. Em poucos passos mostramos onde fica cada coisa."
        : isNews
          ? "O Início e a Bancada do Engrena agora são uma página só, e o menu ficou curto. Nenhuma página foi removida: tudo está em Todas as ferramentas."
          : "Um passeio rápido pelas partes do painel.",
    },
  ];

  if (onHome) {
    steps.push(
      { id: "home", target: "home", title: "O dia em uma linha", description: "O que atrasou, o que é para hoje e o próximo compromisso. Os trechos sublinhados levam direto ao lugar.", side: "bottom", align: "start" },
      { id: "thread", target: "thread", title: "O trabalho e o próximo passo", description: THREAD[work.thread], side: "bottom", align: "center" },
      { id: "organize", target: "organize", title: "Do seu jeito", description: "Em <strong>Organizar</strong> você esconde e ordena os blocos da página, e liga ou desliga funções.", side: "bottom", align: "end" },
    );
  }

  steps.push(
    // No celular tudo o que é da barra fica atrás do botão de menu.
    { id: "menu-button", target: "menu-button", title: "Menu", description: "No celular, o espaço, as funções e as configurações ficam aqui. As ferramentas principais estão na barra de baixo.", side: "bottom", align: "start" },
    { id: "space", target: "space", title: "Onde você está", description: "Alterne entre o <strong>Espaço pessoal</strong> e as suas equipes. Tudo no painel acompanha o espaço escolhido.", side: "right", align: "start" },
    {
      id: "mode",
      target: "mode",
      title: "Seu perfil e suas funções",
      description: `${context.persona ? `O perfil <strong>${escapeHtml(PERSONA_META[context.persona].label)}</strong> traz a função principal` : "A função principal é"}: ${escapeHtml(work.label.toLowerCase())}. Aqui você liga outras, como testar, organizar ou assistir a eventos. Cada uma acrescenta ferramentas e blocos, e sai quando você desligar.`,
      side: "right",
      align: "start",
      fallbackCentered: true,
    },
    {
      id: "tools",
      target: "tools",
      title: "Ferramentas à mão",
      description: `<ul class="rs-tour-tools">${tools.join("")}</ul><p>As outras estão em <strong>Todas as ferramentas</strong>. Lá você escolhe o que fica na barra.</p>`,
      side: "right",
      align: "start",
      fallbackCentered: true,
    },
    {
      id: "search",
      target: "search",
      title: "Buscar e criar",
      description: "Encontre documentos, testes, quadros e tarefas de qualquer página com <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> no Mac). Ao lado, <strong>Criar</strong> abre um item novo sem sair de onde você está.",
      side: "bottom",
      align: "start",
    },
    { id: "alerts", target: "alerts", title: "Avisos e tema", description: "O sino junta convites, menções e lembretes do calendário. O botão ao lado troca entre tema claro e escuro.", side: "bottom", align: "end" },
    { id: "footer", target: "footer", title: "Configurações e mais", description: "Conta, preferências e saída. Para ver este tour de novo, abra <strong>Mais › Rever tour do painel</strong>.", side: "right", align: "end" },
    {
      id: "done",
      target: null,
      title: isNew ? "Tudo pronto" : "É isso",
      description: isNew ? "Comece pelo passo destacado no topo da bancada. O tour fica em <strong>Mais › Rever tour do painel</strong>." : "O tour fica em <strong>Mais › Rever tour do painel</strong> se quiser rever.",
    },
  );
  return steps;
}
