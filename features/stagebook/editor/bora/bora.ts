/**
 * Ponto de entrada do Bora! nos documentos.
 *
 * O Engrena organiza e conecta; o Bora! compõe e comunica (apresentações,
 * portfólio de engenharia, relatórios…). Este arquivo é só a TOMADA onde o
 * Bora! vai ser ligado — nenhuma lógica de IA ou de composição mora aqui
 * (regra do projeto: nada de Bora! paralelo).
 *
 * Como ligar no futuro:
 *   import { registerBoraHandler } from "@/features/stagebook/editor/bora/bora";
 *   registerBoraHandler(async (request) => { ...abre o Bora! com o pedido... });
 *
 * Enquanto ninguém registrar um handler, o botão "Bora!" do editor (barra do
 * topo, menu "/" e paleta de comandos) mostra o que vem por aí, sem ações.
 */

/** Versão do pedido que o editor entrega ao Bora!. Campo novo = opcional; mudar sentido = nova versão. */
export const BORA_REQUEST_VERSION = "1.0";

export type BoraIntent =
  | "apresentacao" // slides a partir da página
  | "portfolio" // seção do caderno/portfólio de engenharia
  | "relatorio" // relatório do período (com blocos conectados)
  | "resumo" // resumo curto da página ou do trecho selecionado
  | "livre"; // pedido em texto livre

export const BORA_INTENTS: { id: BoraIntent; title: string; description: string }[] = [
  { id: "apresentacao", title: "Transformar em apresentação", description: "Slides com os títulos, imagens e resultados desta página." },
  { id: "portfolio", title: "Seção do portfólio de engenharia", description: "Texto no formato do caderno, com evidências conectadas." },
  { id: "relatorio", title: "Relatório do período", description: "Junta a página com testes, metas e decisões ligadas a ela." },
  { id: "resumo", title: "Resumir", description: "Um resumo curto da página ou do trecho selecionado." },
  { id: "livre", title: "Pedir outra coisa", description: "Descreva o que você quer montar a partir desta página." },
];

/** Tudo o que o Bora! recebe de uma página. Sem HTML: Markdown + JSON do Lexical. */
export type BoraRequest = {
  version: typeof BORA_REQUEST_VERSION;
  intent: BoraIntent;
  /** Texto livre (intent "livre"). */
  prompt?: string;
  source: {
    kind: "document";
    id: string;
    title: string;
    icon: string | null;
    /** Página inteira em Markdown (GFM), como na exportação. */
    markdown: string;
    /** Estado do editor (editorState.toJSON()), para quem quiser os blocos. */
    state: unknown;
    /** Trecho selecionado quando o Bora! foi chamado, se houver. */
    selection: string | null;
    /** Ids dos arquivos do Acervo usados em imagens (o Bora! resolve as URLs). */
    imageAssetIds: string[];
  };
};

export type BoraHandler = (request: BoraRequest) => void | Promise<void>;

let handler: BoraHandler | null = null;
const listeners = new Set<() => void>();

/** Liga o Bora! (chamado pelo módulo do Bora! quando ele existir). Devolve o "desligar". */
export function registerBoraHandler(next: BoraHandler): () => void {
  handler = next;
  listeners.forEach((l) => l());
  return () => {
    if (handler === next) {
      handler = null;
      listeners.forEach((l) => l());
    }
  };
}

export const getBoraHandler = () => handler;

/** Para `useSyncExternalStore`: a UI troca "em breve" por ações quando o Bora! liga. */
export function subscribeBora(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Evento que abre o painel do Bora! no editor (menu "/", paleta, atalhos). */
export const OPEN_BORA_EVENT = "stagebook:open-bora";
export const openBora = () => window.dispatchEvent(new Event(OPEN_BORA_EVENT));
