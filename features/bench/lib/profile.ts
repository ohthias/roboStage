/**
 * Perfil e funções da bancada.
 *
 * - O PERFIL é o tipo de conta (`users.personaType`). Ele fixa a função
 *   principal: o que está no topo da bancada e as ferramentas à mão. Trocar de
 *   perfil é em Configurações, com as regras de lá.
 * - As FUNÇÕES a mais são ligadas e desligadas pela pessoa. Cada uma acrescenta
 *   ferramentas à barra e blocos à página inicial, e tira ao desligar.
 *
 * Nada aqui dá ou tira acesso: quem decide o que a conta usa é
 * `accountCapabilities`. O que não está à mão continua em /dashboard/ferramentas.
 *
 * Só dados e regras puras: serve ao servidor, ao navegador e aos testes.
 */
import { isOptionalFor, type AccountCapabilities, type Capability } from "@/features/account/lib/capabilities";
import type { PersonaType } from "@/features/stagebook/lib/persona";

export const FUNCTION_IDS = ["competir", "acompanhar", "testar", "ensinar", "organizar", "explorar", "assistir"] as const;
export type FunctionId = (typeof FUNCTION_IDS)[number];

/** Ferramentas do painel (as chaves do catálogo em nav-model.ts). */
export const TOOL_KEYS = [
  "labtest", "anatix", "quickbrick", "pontuador", "cronometros",
  "tarefas", "kanban", "calendario", "tags", "ciclos",
  "documentos", "diario", "thinklab", "projetos", "acervo",
  "trama", "rastro", "decisoes",
  "planos", "provas", "simulados", "questoes", "minhas-provas",
  "equipe", "legado", "notificacoes",
  "showlive", "eventos", "ligas", "competicao", "rubricas", "necta",
] as const;
export type ToolKey = (typeof TOOL_KEYS)[number];

type BlockInfo = {
  label: string;
  /** Uma frase, na janela "Organizar bancada". */
  description: string;
  /** Coluna estreita. */
  side: boolean;
  /** Só no espaço de uma equipe. */
  team?: boolean;
  needs?: Capability;
};

/** Blocos da página inicial, na ordem em que aparecem em "Organizar bancada". */
export const BLOCKS = {
  fazer: { label: "O que fazer", description: "Suas tarefas por prazo. Dá para concluir e anotar sem sair da página.", side: false },
  agenda: { label: "Próximos dias", description: "Eventos, metas e a sua função na escala nos próximos 14 dias.", side: true },
  decidir: { label: "Esperando você", description: "Revisões pedidas, escala em rascunho e metas perto do prazo.", side: false, team: true },
  comparar: { label: "Comparar configurações", description: "Cada execução do teste, separada pela versão do robô.", side: false, needs: "labtest" },
  integrantes: { label: "Integrantes", description: "Tarefas, execuções e presença de cada pessoa da equipe.", side: false, team: true },
  telemetria: { label: "Sessões do Anatix", description: "Últimas leituras do robô, prontas para abrir ao lado do teste.", side: true, needs: "labtest" },
  metas: { label: "Metas", description: "Critérios cumpridos e prazo de cada meta aberta.", side: true },
  turma: { label: "Turma", description: "Provas abertas, entregas e as questões que mais deram erro.", side: false, needs: "exams.create" },
  aulas: { label: "Planos e aulas", description: "O que está em rascunho e o que já foi publicado.", side: true, needs: "exams.create" },
  showlive: { label: "Eventos no ShowLive", description: "Ao vivo, rascunhos e encerrados, com o código do telão.", side: false },
  competicoes: { label: "Competições no calendário", description: "Etapas, seletivas e inscrições publicadas no NECTA.", side: false },
  ligas: { label: "Suas ligas", description: "Página, pontuador e regras das ligas que você marcou.", side: true },
  aprender: { label: "Para aprender e testar", description: "Tutoriais e ferramentas que funcionam sem equipe.", side: false },
  continuar: { label: "Continue de onde parou", description: "O que você abriu por último, em qualquer ferramenta.", side: true },
  equipe: { label: "Na equipe", description: "O que aconteceu na equipe nos últimos dias.", side: true, team: true },
} as const satisfies Record<string, BlockInfo>;
export type BlockId = keyof typeof BLOCKS;
export const BLOCK_IDS = Object.keys(BLOCKS) as BlockId[];

/** O fio que a bancada mostra no topo: como o trabalho passa de uma ferramenta para a outra. */
export type ThreadKind = "teste" | "aula" | "evento" | "liga";

export type BenchFunction = {
  id: FunctionId;
  label: string;
  /** Uma frase, na janela "Funções". */
  hint: string;
  /** Sem isto na conta, a função não aparece. */
  needs?: Capability;
  thread: ThreadKind;
  /** Ferramentas e blocos quando é a função principal do perfil. */
  hooks: ToolKey[];
  blocks: BlockId[];
  /** O que ela acrescenta quando é ligada em outro perfil. */
  adds: { hooks: ToolKey[]; blocks: BlockId[] };
  /** Ordem do menu "Criar" (ids de QUICK_CREATE). */
  create: string[];
};

export const FUNCTIONS: Record<FunctionId, BenchFunction> = {
  competir: {
    id: "competir",
    label: "Competir",
    hint: "Treinar, cumprir as tarefas e chegar pronto na mesa.",
    needs: "labtest",
    thread: "teste",
    hooks: ["labtest", "tarefas", "calendario", "quickbrick", "documentos", "diario", "equipe", "pontuador"],
    blocks: ["fazer", "agenda", "comparar", "metas", "continuar", "equipe"],
    adds: { hooks: ["labtest", "quickbrick", "pontuador"], blocks: ["comparar", "metas"] },
    create: ["journal", "test", "document", "thinklab"],
  },
  acompanhar: {
    id: "acompanhar",
    label: "Acompanhar a equipe",
    hint: "Ver o andamento de cada pessoa, distribuir tarefas e decidir.",
    thread: "teste",
    hooks: ["equipe", "kanban", "calendario", "tags", "labtest", "documentos", "rastro", "decisoes"],
    blocks: ["decidir", "agenda", "integrantes", "metas", "fazer", "comparar", "equipe", "continuar"],
    adds: { hooks: ["equipe", "kanban", "rastro"], blocks: ["decidir", "integrantes", "metas"] },
    create: ["milestone", "board", "event", "test", "document"],
  },
  testar: {
    id: "testar",
    label: "Testar e analisar",
    hint: "Rodar experimentos, comparar configurações e ler a telemetria.",
    needs: "labtest",
    thread: "teste",
    hooks: ["labtest", "anatix", "quickbrick", "documentos", "decisoes", "kanban", "thinklab"],
    blocks: ["comparar", "telemetria", "fazer", "continuar", "agenda"],
    adds: { hooks: ["labtest", "anatix"], blocks: ["comparar", "telemetria"] },
    create: ["test", "document", "thinklab", "journal", "board"],
  },
  ensinar: {
    id: "ensinar",
    label: "Ensinar",
    hint: "Planejar aulas, aplicar provas e ver onde a turma errou.",
    needs: "exams.create",
    thread: "aula",
    hooks: ["planos", "provas", "questoes", "simulados", "documentos", "calendario", "equipe"],
    blocks: ["turma", "aulas", "fazer", "agenda", "continuar", "metas"],
    adds: { hooks: ["planos", "provas"], blocks: ["turma", "aulas"] },
    create: ["plan", "exam", "question", "mock", "document", "event"],
  },
  organizar: {
    id: "organizar",
    label: "Organizar eventos",
    hint: "Preparar a competição, a arena e a equipe de apoio.",
    thread: "evento",
    hooks: ["showlive", "calendario", "kanban", "eventos", "pontuador", "cronometros", "rubricas", "documentos"],
    blocks: ["showlive", "agenda", "fazer", "competicoes", "continuar"],
    adds: { hooks: ["showlive", "cronometros"], blocks: ["showlive"] },
    create: ["event", "board", "document", "project"],
  },
  explorar: {
    id: "explorar",
    label: "Explorar",
    hint: "Conhecer as modalidades, aprender e experimentar.",
    thread: "liga",
    hooks: ["ligas", "necta", "competicao", "quickbrick", "labtest", "thinklab", "documentos"],
    blocks: ["aprender", "ligas", "competicoes", "continuar", "agenda"],
    adds: { hooks: ["ligas", "necta"], blocks: ["aprender", "ligas"] },
    create: ["document", "thinklab", "test", "journal"],
  },
  assistir: {
    id: "assistir",
    label: "Assistir a eventos",
    hint: "Achar competições e seguir a programação e os resultados.",
    thread: "liga",
    hooks: ["eventos", "showlive", "ligas", "necta", "calendario", "competicao"],
    blocks: ["competicoes", "ligas", "showlive", "agenda", "aprender"],
    adds: { hooks: ["eventos", "showlive"], blocks: ["competicoes", "showlive"] },
    create: ["event", "document"],
  },
};

type Profile = { base: FunctionId; /** Ligadas de saída. */ on: FunctionId[]; /** As que este perfil pode ligar. */ extras: FunctionId[] };

const PROFILES: Record<PersonaType, Profile> = {
  competidor: { base: "competir", on: ["testar"], extras: ["testar", "explorar", "assistir", "organizar"] },
  mentor_tecnico: { base: "acompanhar", on: ["testar"], extras: ["testar", "ensinar", "organizar", "explorar", "assistir"] },
  professor: { base: "ensinar", on: ["acompanhar"], extras: ["acompanhar", "organizar", "explorar", "assistir"] },
  organizador: { base: "organizar", on: ["assistir"], extras: ["assistir", "acompanhar", "testar", "explorar"] },
  entusiasta: { base: "explorar", on: ["assistir"], extras: ["assistir", "testar", "ensinar", "organizar", "acompanhar"] },
};
type Persona = PersonaType | null | undefined;
/** Conta que ainda não escolheu o tipo usa a bancada do Entusiasta. */
const profileOf = (persona: Persona): Profile => PROFILES[persona ?? "entusiasta"];

export const baseFunction = (persona: Persona): BenchFunction => FUNCTIONS[profileOf(persona).base];

/** As funções que a pessoa pode ligar. `blocked` = depende de uma preferência da conta. */
export function extraFunctions(persona: Persona, caps: AccountCapabilities): (BenchFunction & { blocked: boolean })[] {
  return profileOf(persona).extras.flatMap((id) => {
    const f = FUNCTIONS[id];
    const ok = !f.needs || caps[f.needs];
    return ok || isOptionalFor(persona, f.needs!) ? [{ ...f, blocked: !ok }] : [];
  });
}

const isIn =
  <T extends string>(all: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (all as readonly string[]).includes(v);
export const isFunctionId = isIn(FUNCTION_IDS);
const isToolKey = isIn(TOOL_KEYS);
export const isBlockId = isIn(BLOCK_IDS);

/* ------------------------------------------------------------ preferências */

export type BlockLayout = { order: BlockId[]; hidden: BlockId[] };
/** O que a pessoa mudou em um perfil. Campo ausente = padrão. */
export type ProfilePrefs = {
  /** Funções a mais que estão ligadas. */
  functions?: FunctionId[];
  /** Ferramentas da barra, na ordem. */
  hooks?: ToolKey[];
  blocks?: BlockLayout;
};
/** Guardado em `user_preferences.bancada_layout`, por perfil: trocar de tipo de conta e voltar não perde nada. */
export type BenchPrefs = { profiles: Partial<Record<PersonaType, ProfilePrefs>> };

/** Quantas ferramentas cabem na barra sem virar uma lista para rolar. */
export const MAX_HOOKS = 12;

const list = <T>(v: unknown, ok: (x: unknown) => x is T): T[] => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export const cleanHooks = (v: unknown): ToolKey[] => list(v, isToolKey).slice(0, MAX_HOOKS);
export const cleanFunctions = (v: unknown): FunctionId[] => list(v, isFunctionId);
export function cleanBlocks(v: unknown): BlockLayout {
  const raw = record(v);
  return { order: list(raw.order, isBlockId), hidden: list(raw.hidden, isBlockId) };
}

/** Lê o que veio do banco sem confiar no formato (o de 2026 tinha outras chaves e é ignorado). */
export function normalizePrefs(value: unknown): BenchPrefs {
  const out: BenchPrefs = { profiles: {} };
  for (const [persona, v] of Object.entries(record(record(value).profiles))) {
    if (!Object.hasOwn(PROFILES, persona)) continue;
    const raw = record(v);
    out.profiles[persona as PersonaType] = {
      ...(raw.functions !== undefined && { functions: cleanFunctions(raw.functions) }),
      ...(raw.hooks !== undefined && { hooks: cleanHooks(raw.hooks) }),
      ...(raw.blocks !== undefined && { blocks: cleanBlocks(raw.blocks) }),
    };
  }
  return out;
}

export type Bench = {
  base: BenchFunction;
  /** Funções a mais ligadas, na ordem do perfil. */
  extras: BenchFunction[];
  hooks: ToolKey[];
  /** A pessoa montou a própria barra. */
  ownHooks: boolean;
  blocks: BlockLayout;
  ownBlocks: boolean;
  threads: ThreadKind[];
  create: string[];
};

const unique = <T>(items: T[]) => [...new Set(items)];
/** Ferramentas de fábrica: as da função principal e as que cada função ligada acrescenta. */
const defaultHooks = (base: BenchFunction, extras: BenchFunction[]) => unique([...base.hooks, ...extras.flatMap((f) => f.adds.hooks)]).slice(0, MAX_HOOKS);

/** Junta o perfil, as funções ligadas e o que a pessoa arrumou. A barra e a página inicial leem daqui. */
export function resolveBench(persona: Persona, prefs: ProfilePrefs | undefined, caps: AccountCapabilities): Bench {
  const base = baseFunction(persona);
  const wanted = prefs?.functions ?? profileOf(persona).on;
  const extras = extraFunctions(persona, caps).filter((f) => !f.blocked && wanted.includes(f.id));
  const own = unique([...base.blocks, ...extras.flatMap((f) => f.adds.blocks)]);
  const order = (prefs?.blocks?.order ?? []).filter((b) => own.includes(b));
  return {
    base,
    extras,
    hooks: prefs?.hooks ?? defaultHooks(base, extras),
    ownHooks: prefs?.hooks !== undefined,
    // Bloco de função ligada depois entra no fim, visível.
    blocks: { order: unique([...order, ...own]), hidden: (prefs?.blocks?.hidden ?? []).filter((b) => own.includes(b)) },
    ownBlocks: prefs?.blocks !== undefined,
    threads: unique([base.thread, ...extras.map((f) => f.thread)]),
    create: unique([...base.create, ...extras.flatMap((f) => f.create)]),
  };
}

/** Liga ou desliga uma função. Numa barra já arrumada à mão, só entram e saem as ferramentas dela. */
export function toggleFunction(persona: Persona, prefs: ProfilePrefs | undefined, caps: AccountCapabilities, id: FunctionId, on: boolean): ProfilePrefs {
  const before = resolveBench(persona, prefs, caps);
  const functions = on ? unique([...before.extras.map((f) => f.id), id]) : before.extras.map((f) => f.id).filter((f) => f !== id);
  const next: ProfilePrefs = { ...prefs, functions };
  if (prefs?.hooks) {
    const kept = resolveBench(persona, { functions }, caps).hooks;
    const { hooks } = FUNCTIONS[id].adds;
    next.hooks = on ? unique([...prefs.hooks, ...hooks]).slice(0, MAX_HOOKS) : prefs.hooks.filter((k) => kept.includes(k) || !hooks.includes(k));
  }
  return next;
}

/** Blocos para mostrar: sem os ocultos, os que pedem equipe no espaço pessoal e os que a conta não usa. */
export const visibleBlocks = (bench: Bench, inTeam: boolean, caps: AccountCapabilities): BlockId[] =>
  bench.blocks.order.filter((id) => !bench.blocks.hidden.includes(id) && blockAllowed(id, inTeam, caps));

export function blockAllowed(id: BlockId, inTeam: boolean, caps: AccountCapabilities): boolean {
  const b = BLOCKS[id] as BlockInfo;
  return (!b.team || inTeam) && (!b.needs || caps[b.needs]);
}
