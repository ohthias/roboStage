/**
 * Tour do painel (driver.js). Sem dependências de servidor nem de DOM: decide
 * SE o tour aparece, em QUAL modo e monta os passos. O componente
 * `dashboard-tour.tsx` só filtra os passos visíveis e chama o driver.
 *
 * Dois públicos:
 * - "welcome": conta nova (acabou o onboarding e nunca viu o tour) → apresenta o painel.
 * - "novidades": quem já usava o RoboStage e entra pela primeira vez neste
 *   modelo de painel (menu por tipo de conta, caminho na navbar, busca única,
 *   home por conta) → mostra o que mudou.
 * - "replay": aberto à mão em "Mais › Rever tour do painel".
 */
import { PERSONA_META, type PersonaType } from "@/features/stagebook/lib/persona";
import { navbarShortcuts, navGroups, type NavContext } from "../nav-model";
import { describeTool } from "./tool-descriptions";

/**
 * Suba esta versão quando o painel mudar o bastante para valer um tour novo:
 * todo mundo com versão diferente vê o tour (em modo "novidades") uma vez.
 */
export const DASHBOARD_TOUR_VERSION = "2026.12-painel";

/** Até quantos dias depois do onboarding a conta ainda conta como nova. */
export const NEW_ACCOUNT_WINDOW_DAYS = 14;

export type TourMode = "welcome" | "novidades" | "replay";

/** Seletor `[data-tour="…"]` de cada parte do shell (ver dashboard/layout.tsx). */
export type TourTarget =
  | "menu-button"
  | "space"
  | "nav"
  | "breadcrumb"
  | "search"
  | "shortcuts"
  | "alerts"
  | "account"
  | "footer"
  | "home"
  /** Um grupo da barra lateral (`data-tour-group` em nav-links.tsx). */
  | `group:${string}`;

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

export const tourSelector = (target: TourTarget) =>
  target.startsWith("group:") ? `[data-tour-group="${target.slice(6)}"]` : `[data-tour="${target}"]`;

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

/** "A, B e C" */
function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

const HOME_BY_PERSONA: Record<PersonaType, string> = {
  mentor_tecnico: "o pulso da equipe, o que espera uma decisão sua e o desempenho por teste",
  professor: "sua próxima aula: eventos, materiais em andamento e tarefas com prazo",
  competidor: "o que fazer hoje: a sessão de treino, sua função na escala, tarefas e testes",
  organizador: "o seu evento: ShowLive, eventos por estado e as ferramentas de arena",
  entusiasta: "o que descobrir e experimentar: ligas, ferramentas e o que você abriu por último",
};

export function buildTourSteps(input: {
  mode: TourMode;
  context: NavContext;
  userName?: string | null;
  /** O passo da home só faz sentido em /dashboard. */
  onHome: boolean;
}): TourStep[] {
  const { mode, context, onHome } = input;
  const persona = context.persona;
  const personaLabel = persona ? PERSONA_META[persona].label.toLowerCase() : null;
  const firstName = input.userName?.trim().split(/\s+/)[0];
  const isNew = mode === "welcome";
  const isNews = mode === "novidades";

  const groups = navGroups(context);
  const mainGroups = groups.filter((g) => !g.defaultClosed).slice(0, 3).map((g) => `<strong>${escapeHtml(g.label)}</strong>`);
  const hasMore = groups.some((g) => g.defaultClosed);
  const shortcuts = navbarShortcuts(context).map((s) => escapeHtml(s.label));

  const steps: TourStep[] = [];

  // 1. Abertura
  steps.push({
    id: "intro",
    target: null,
    title: isNew
      ? firstName
        ? `Boas-vindas ao RoboStage, ${escapeHtml(firstName)}!`
        : "Boas-vindas ao RoboStage!"
      : isNews
        ? "O painel mudou"
        : "Tour do painel",
    description: isNew
      ? "Este é o seu painel: treino, equipe, documentos e eventos no mesmo lugar. Em poucos passos mostramos onde fica cada coisa e para que serve cada ferramenta."
      : isNews
        ? "Reorganizamos o painel em volta do seu tipo de conta. Nenhuma página foi removida, só mudaram de lugar. Veja o que há de novo e onde ficou cada ferramenta."
        : "Um passeio rápido pelas partes do painel.",
  });

  // 2. Celular: tudo da barra lateral fica atrás do botão de menu.
  steps.push({
    id: "menu-button",
    target: "menu-button",
    title: "Menu",
    description:
      "No celular, o menu, a troca de espaço e as configurações ficam aqui. Toque para abrir.",
    side: "bottom",
    align: "start",
  });

  // 3. Espaços
  steps.push({
    id: "space",
    target: "space",
    title: isNew ? "Seus espaços" : "Troca de espaço",
    description: isNew
      ? "Alterne entre o <strong>Espaço pessoal</strong> e as equipes de que você participa. O que você vê no painel acompanha o espaço escolhido."
      : "O espaço pessoal e as equipes continuam aqui. Ao trocar, o menu e a home se ajustam ao espaço.",
    side: "right",
    align: "start",
  });

  // 4. Menu lateral por tipo de conta
  const navIntro = personaLabel
    ? `O menu está organizado para <strong>${escapeHtml(personaLabel)}</strong>: primeiro ${joinPt(mainGroups)}.`
    : `As seções do painel ficam aqui: ${joinPt(mainGroups)}, entre outras.`;
  const navMore = hasMore
    ? " O que não é prioridade para o seu perfil fica em <strong>Mais recursos</strong>, recolhido no fim da lista."
    : "";
  steps.push({
    id: "nav",
    target: "nav",
    title: isNews ? "Menu novo, por tipo de conta" : "Menu",
    description: `${navIntro}${navMore} Clique no ícone de painel no topo da barra para expandir ou recolher. A seguir, o que é cada ferramenta.`,
    side: "right",
    align: "center",
  });

  // 4b. Ferramentas: um passo por grupo da barra, com o que cada uma é.
  groups.forEach((group, i) => {
    const items = group.items.map((item) => {
      const what = describeTool(item);
      return `<li><strong>${escapeHtml(item.label)}</strong>${what ? ` · ${escapeHtml(what)}` : ""}</li>`;
    });
    const lead = group.defaultClosed
      ? "Fica recolhido no fim do menu. Clique no título para abrir."
      : i === 0 && persona
        ? "O primeiro grupo do seu menu."
        : "";
    steps.push({
      id: `tools-${group.id}`,
      target: `group:${group.id}`,
      title: group.label,
      description: `${lead ? `<p>${lead}</p>` : ""}<ul class="rs-tour-tools">${items.join("")}</ul>`,
      side: "right",
      align: "start",
      fallbackCentered: true,
    });
  });

  // 5. Caminho
  steps.push({
    id: "breadcrumb",
    target: "breadcrumb",
    title: "Onde você está",
    description: isNews
      ? "Novo: a navbar mostra <strong>Espaço › Seção › Página</strong>. Em subpáginas, clique no nome da página para voltar à lista."
      : "Aqui aparece o caminho <strong>Espaço › Seção › Página</strong>. Clique em uma parte para voltar a ela.",
    side: "bottom",
    align: "start",
  });

  // 6. Busca e Criar
  steps.push({
    id: "search",
    target: "search",
    title: isNews ? "Busca única e criar rápido" : "Buscar e criar",
    description:
      "Encontre documentos, testes, quadros e equipes de qualquer página com <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> no Mac). Ao lado, <strong>Criar</strong> abre um item novo sem sair de onde você está.",
    side: "bottom",
    align: "start",
  });

  // 7. Atalhos
  if (shortcuts.length > 0) {
    steps.push({
      id: "shortcuts",
      target: "shortcuts",
      title: "Atalhos",
      description: `${joinPt(shortcuts)} a um clique, de qualquer página${personaLabel ? `, escolhidos para ${escapeHtml(personaLabel)}` : ""}.`,
      side: "bottom",
      align: "end",
    });
  }

  // 8. Notificações e tema
  steps.push({
    id: "alerts",
    target: "alerts",
    title: "Notificações e tema",
    description:
      "O sino junta convites, menções e lembretes do calendário. O botão ao lado troca entre tema claro e escuro.",
    side: "bottom",
    align: "end",
  });

  // 9. Conta
  steps.push({
    id: "account",
    target: "account",
    title: "Sua conta",
    description: personaLabel
      ? `Perfil, preferências e tipo de conta. Se você trocar de <strong>${escapeHtml(personaLabel)}</strong> para outro tipo, o menu e a home mudam na hora.`
      : "Perfil, preferências e tipo de conta. Escolha um tipo de conta para o menu e a home se organizarem para você.",
    side: "bottom",
    align: "end",
  });

  // 10. Rodapé da barra
  steps.push({
    id: "footer",
    target: "footer",
    title: "Configurações e mais",
    description:
      "Configurações, links extras e saída da conta. Para ver este tour de novo, abra <strong>Mais › Rever tour do painel</strong>.",
    side: "right",
    align: "end",
  });

  // 11. Home por tipo de conta
  if (onHome) {
    steps.push({
      id: "home",
      target: "home",
      title: isNews ? "Uma home para cada conta" : "Sua página inicial",
      description: persona
        ? `A página inicial mostra ${HOME_BY_PERSONA[persona]}.`
        : `A página inicial mostra ${HOME_BY_PERSONA.entusiasta}.`,
      side: "bottom",
      align: "center",
    });
  }

  // 12. Fim
  steps.push({
    id: "done",
    target: null,
    title: isNew ? "Tudo pronto" : "É isso",
    description: isNew
      ? "Comece pelo que mais importa para você agora. Se precisar, o tour fica em <strong>Mais › Rever tour do painel</strong>."
      : "Bom trabalho! O tour fica em <strong>Mais › Rever tour do painel</strong> se quiser rever.",
  });

  return steps;
}
