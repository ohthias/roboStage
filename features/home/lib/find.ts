/**
 * Busca do site ("O que você quer fazer?"): ferramentas por liga, produtos,
 * entradas por código e páginas do projeto. Dados puros, sem servidor.
 *
 * Os endereços das ferramentas vêm de `home-data.ts`. `words` guarda as palavras
 * que as pessoas usam de verdade, incluindo as buscas que trazem gente do Google
 * ("calculadora fll bioglow", "contador de pontos fll", "rubrica fll").
 */
import { LEAGUES, LEAGUE_ENTRIES, MOMENTS, leaguePath, toolHref, type HomeLeague } from "./home-data";

export type FindItem = {
  label: string;
  hint: string;
  href: string;
  league?: HomeLeague;
  /** Pede login. */
  account?: boolean;
  words: string;
};

const TOOL_WORDS: Record<string, string> = {
  score: "pontuar pontuacao pontos calculadora contador somar missoes placar sumula simular nota",
  timers: "timer cronometro tempo relogio round partida 2:30 contagem",
  labtest: "testar teste calibrar motor pid giroscopio consistencia comparar execucao",
  anatix: "telemetria sensor serial arduino pybricks grafico dados ao vivo",
  quickbrick: "estrategia trajetoria swot risco mapa arena robo 3d simulador engrenagem",
  alliance: "alianca estrategia prancheta tatica",
  scouting: "scout quickscout equipes opr ftcscout adversario",
  gamepad: "controle piloto comandos botoes",
  recall: "juizes perguntas entrevista avaliacao treino sala flashcard",
  rubric: "rubrica rubricas avaliacao juizes ficha artistica",
  teorica: "prova teorica questoes simulado gabarito estudar",
  checklist: "lista levar torneio conferir mala confia confira",
  engrena: "documentos tarefas kanban calendario caderno diario stagebook organizar",
  docs: "regras regulamento livro de regras manual pdf documentos oficiais guia",
};

const ACCOUNT_TOOLS = new Set(["labtest", "engrena"]);

const perLeague: FindItem[] = MOMENTS.flatMap((m) =>
  m.tools.flatMap<FindItem>((t) =>
    t.href
      ? [{ label: t.title, hint: t.description, href: t.href, account: ACCOUNT_TOOLS.has(t.id), words: TOOL_WORDS[t.id] ?? "" }]
      : t.leagues.map((l) => ({
          label: `${t.title} ${LEAGUE_ENTRIES[l].short}`,
          hint: t.description,
          href: toolHref(t, l),
          league: l,
          words: `${TOOL_WORDS[t.id] ?? ""} ${LEAGUE_ENTRIES[l].name}`,
        })),
  ),
);

const leagues: FindItem[] = LEAGUES.map((l) => ({
  label: LEAGUE_ENTRIES[l].name,
  hint: LEAGUE_ENTRIES[l].context,
  href: leaguePath(l),
  league: l,
  words: `${LEAGUE_ENTRIES[l].short} competicao liga torneio`,
}));

const site: FindItem[] = [
  { label: "Pontuar BIOGLOW", hint: "Rodada completa da FLL 2026/2027", href: "/fll/score/bioglow", league: "fll", words: "pontuador calculadora contador de pontos fll bioglow missoes" },
  { label: "Timer do round", hint: "2:30 da FLL, com alertas sonoros", href: "/fll/timers/robot-game", league: "fll", words: "cronometro tempo fll mesa relogio" },
  { label: "Cronômetro FTC", hint: "Autônomo, transição e TeleOp", href: "/ftc/timers/match", league: "ftc", words: "timer partida tempo match" },
  { label: "Entrar em uma aula", hint: "Cole o link que o professor enviou", href: "/aula", words: "aluno turma professor codigo link" },
  { label: "Responder uma prova", hint: "Digite o código de 6 caracteres", href: "/prova", words: "aluno codigo simulado teste" },
  { label: "Aula de exemplo", hint: "Veja como a turma recebe a aula", href: "/aula/exemplo", words: "professor modelo demonstracao" },
  { label: "ShowLive", hint: "Placar, mesas e telão para o seu evento", href: "/showlive", words: "evento torneio seletiva amistoso telao ranking placar organizar transmitir" },
  { label: "Simulador da OBR", hint: "Programe um robô com blocos ou C++", href: "/obr/simulador", league: "obr", words: "programar codigo linha robo virtual arduino" },
  { label: "Seguidor de linha", hint: "Ajuste o PID e veja o efeito", href: "/obr/resgate/seguidor-de-linha", league: "obr", words: "pid linha sensor curva" },
  { label: "Torque", hint: "Uma palavra de robótica por dia", href: "/torque", words: "jogo palavra termo diario" },
  { label: "Espaço da equipe", hint: "Treinos, escala, marcos e documentos", href: "/equipe", account: true, words: "time membros convidar mentor tecnico treino presenca" },
  { label: "NECTA", hint: "Notícias, tutoriais e eventos", href: "/news", words: "noticia blog novidade artigo" },
  { label: "Calendário de eventos", hint: "Etapas, seletivas e prazos", href: "/news?categoria=eventos", words: "data inscricao torneio agenda quando" },
  { label: "Recursos e como usar", hint: "Passo a passo com demonstrações", href: "/recursos", words: "guia tutorial aprender ajuda" },
  { label: "Central de ajuda", hint: "Dúvidas por ferramenta", href: "/help", words: "suporte problema erro duvida contato" },
  { label: "Roboticar", hint: "Projetos de equipes e números da robótica", href: "/roboticar", words: "comunidade iniciativas dados obr brasil" },
  { label: "Faz Parte", hint: "Relatos, pausa e conversas", href: "/faz-parte", words: "emocoes ansiedade nervoso calma sentir" },
  { label: "Roadmap 2027", hint: "O que vem em cada versão", href: "/roadmap", words: "futuro planejamento proxima versao" },
  { label: "Changelog", hint: "O que já mudou", href: "/changelog", words: "versao atualizacao novidades" },
  { label: "Marca e logos", hint: "Baixe logos e copie as cores", href: "/assets", words: "logo identidade cores download imprensa" },
  { label: "Apoie o projeto", hint: "Contribua com código, ideias ou divulgação", href: "/sponsors", words: "contribuir doar patrocinio github" },
  { label: "Sobre o RoboStage", hint: "De onde veio e quem faz", href: "/about", words: "historia quem criador projeto" },
];

const seen = new Set<string>();
export const FIND_ITEMS: FindItem[] = [...site, ...leagues, ...perLeague].filter((i) => !seen.has(i.href) && seen.add(i.href));

/** Os que aparecem antes de digitar: os mais abertos do site. */
export const FIND_TOP = ["/fll/score/bioglow", "/obr/score", "/fll/rubric", "/ftc/timers/match", "/obr/simulador"].map((h) => FIND_ITEMS.find((i) => i.href === h)!);

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const STOP = new Set(["a", "o", "as", "os", "de", "da", "do", "das", "dos", "para", "em", "um", "uma", "e", "no", "na", "como", "quero", "meu", "minha"]);

const indexed = FIND_ITEMS.map((item) => ({ item, label: plain(item.label), all: plain(`${item.label} ${item.hint} ${item.words}`).split(/[^a-z0-9:]+/) }));

/**
 * Nome pesa mais que sinônimo. Vale primeiro quem tem todas as palavras digitadas;
 * se ninguém tiver, aparece quem acertou mais ("livro de regras fll bioglow").
 */
export function find(query: string, limit = 7): FindItem[] {
  const terms = plain(query).split(/[^a-z0-9:]+/).filter((t) => t && !STOP.has(t));
  if (!terms.length) return [];
  return indexed
    .map(({ item, label, all }, order) => {
      let score = 0;
      let hits = 0;
      for (const t of terms) {
        if (!all.some((w) => w.startsWith(t))) continue;
        hits++;
        score += label.startsWith(t) ? 6 : label.split(" ").some((w) => w.startsWith(t)) ? 4 : 1;
      }
      return { item, score, hits, order };
    })
    .filter((r, _, rows) => r.hits > 0 && r.hits * 2 >= terms.length && r.hits === Math.max(...rows.map((x) => x.hits)))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((r) => r.item);
}
