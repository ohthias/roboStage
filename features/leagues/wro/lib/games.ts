/**
 * Jogos do Pontuador da WRO, em dados puros. A conta fica em `scoring.ts`.
 *
 * Cada linha é um grupo de objetos iguais (`count`) que cai em estados que não
 * se somam (`states`): uma caixa está toda na bancada, parte dela na bancada ou
 * em pé no tapete, nunca em dois ao mesmo tempo. Uma linha de sim/não é
 * `count: 1` com um estado só.
 *
 * Fontes: WRO-2027-Future-Engineers-Game-Rules.pdf e
 * WRO-2026-RoboMission-{Elementary,Junior,Senior}-Game-Rules.pdf (15/01/2026).
 */

export type ScoreState = { id: string; label: string; points: number };

export type ScoreLine = {
  id: string;
  label: string;
  hint?: string;
  count: number;
  states: ScoreState[];
  /** Só vale se uma destas linhas tiver ao menos um objeto em um dos estados. `"any"` = qualquer outro ponto. */
  requires?: "any" | { line: string; states: string[]; text: string };
};

export type ScoreSection = { id: string; title: string; text?: string; lines: ScoreLine[] };

export type WroGame = {
  id: string;
  category: "Future Engineers" | "RoboMission";
  season: 2026 | 2027;
  group: string;
  /** Nome curto na escolha do jogo. */
  name: string;
  title: string;
  summary: string;
  seconds: number;
  max: number;
  sections: ScoreSection[];
  /** Future Engineers: até 50 pontos da regra surpresa. */
  surpriseMax?: number;
  /** Future Engineers: tirar o robô do campo para reparo divide a rodada por 2. */
  repairHalves?: boolean;
  rulesUrl: string;
};

const RULES = "https://wro-association.org/wp-content/uploads";
const one = (id: string, label: string, points: number, extra: Partial<ScoreLine> = {}): ScoreLine => ({
  id,
  label,
  count: 1,
  states: [{ id: "sim", label: "Sim", points }],
  ...extra,
});

/* ------------------------------------------- Future Engineers 2027 */

const FE_BASE = {
  category: "Future Engineers",
  season: 2027,
  seconds: 180,
  max: 150,
  surpriseMax: 50,
  repairHalves: true,
  rulesUrl: `${RULES}/WRO-2027-Future-Engineers-Game-Rules.pdf`,
} as const;

const PARKING = one("estacionar", "Robô parado na estação de recarga", 10, {
  hint: "Alguma parte do robô fica sobre a área amarela. Só vale com outro ponto na rodada.",
  requires: "any",
});

const ORDER_PICKING: ScoreSection[] = [
  {
    id: "retirada",
    title: "Retirada",
    text: "Cinco caixas pedidas e quatro que devem ficar.",
    lines: [
      one("saida", "Robô saiu da estação de recarga", 1),
      { id: "retiradas", label: "Caixas pedidas fora da estante", count: 5, states: [{ id: "fora", label: "Retirada", points: 3 }] },
      {
        id: "mantidas",
        label: "Caixas não pedidas no lugar",
        count: 4,
        states: [{ id: "lugar", label: "No lugar", points: 1 }],
        requires: { line: "retiradas", states: ["fora"], text: "Só vale depois de retirar uma caixa pedida." },
      },
    ],
  },
  {
    id: "transporte",
    title: "Transporte",
    lines: [
      one("fora-estoque", "Ao menos uma caixa pedida toda fora da Storage Zone", 10),
      one("na-zona", "Ao menos uma caixa pedida toda dentro da Workbench Zone", 10),
    ],
  },
  {
    id: "entrega",
    title: "Entrega",
    lines: [
      {
        id: "caixas",
        label: "Onde ficou cada caixa pedida",
        hint: "Cada caixa conta uma vez, no estado que vale mais.",
        count: 5,
        states: [
          { id: "total", label: "Toda na bancada", points: 10 },
          { id: "parcial", label: "Parte na bancada", points: 5 },
          { id: "tapete", label: "Em pé no tapete", points: 2 },
        ],
      },
      PARKING,
    ],
  },
];

const FE: WroGame[] = [
  {
    ...FE_BASE,
    id: "fe-2027-senior-1",
    group: "Senior",
    name: "Missão 1",
    title: "Rack Clearance",
    summary: "Esvazie a estante: leve as cinco caixas para a bancada.",
    sections: [
      {
        id: "retirada",
        title: "Retirada",
        lines: [
          one("saida", "Robô saiu da estação de recarga", 5),
          { id: "retiradas", label: "Caixas fora da estante", count: 5, states: [{ id: "fora", label: "Retirada", points: 3 }] },
        ],
      },
      {
        id: "transporte",
        title: "Transporte",
        lines: [
          one("fora-estoque", "Ao menos uma caixa toda fora da Storage Zone", 10),
          one("na-zona", "Ao menos uma caixa toda dentro da Workbench Zone", 10),
        ],
      },
      {
        id: "entrega",
        title: "Entrega",
        lines: [
          {
            id: "caixas",
            label: "Onde ficou cada caixa",
            hint: "Cada caixa conta uma vez, no estado que vale mais.",
            count: 5,
            states: [
              { id: "total", label: "Toda na bancada", points: 10 },
              { id: "parcial", label: "Parte na bancada", points: 5 },
              { id: "tapete", label: "Em pé no tapete", points: 2 },
            ],
          },
          PARKING,
        ],
      },
    ],
  },
  {
    ...FE_BASE,
    id: "fe-2027-senior-2",
    group: "Senior",
    name: "Missão 2",
    title: "Order Picking",
    summary: "Leia os cartões do pedido e traga só as caixas pedidas.",
    sections: ORDER_PICKING,
  },
  {
    ...FE_BASE,
    id: "fe-2027-advanced-1",
    group: "Advanced",
    name: "Missão 1",
    title: "Route Replanning",
    summary: "O pedido da missão 2 da Senior, com dois corredores bloqueados por cones. Derrubar um cone encerra a rodada.",
    sections: ORDER_PICKING,
  },
  {
    ...FE_BASE,
    id: "fe-2027-advanced-2",
    group: "Advanced",
    name: "Missão 2",
    title: "Product Classification",
    summary: "Identifique o produto de cada caixa e guarde na fileira e no nível certos.",
    sections: [
      {
        id: "transporte",
        title: "Transporte",
        text: "O produto precisa continuar dentro da caixa.",
        lines: [
          one("saida", "Robô saiu da estação de recarga", 1),
          one("fora-zona", "Ao menos uma caixa com produto toda fora da Workbench Zone", 10),
          one("no-estoque", "Ao menos uma caixa com produto toda dentro da Storage Zone", 10),
        ],
      },
      {
        id: "estante",
        title: "Estante",
        lines: [
          {
            id: "caixas",
            label: "Onde ficou cada caixa com produto",
            hint: "Cada caixa conta uma vez, no estado que vale mais.",
            count: 4,
            states: [
              { id: "total", label: "Toda no lugar certo", points: 15 },
              { id: "parcial", label: "Parte no lugar certo", points: 10 },
              { id: "tapete", label: "Em pé no tapete", points: 5 },
            ],
          },
          {
            id: "vazias",
            label: "Caixas vazias no lugar",
            count: 3,
            states: [{ id: "lugar", label: "No lugar", points: 3 }],
            requires: { line: "caixas", states: ["total", "parcial"], text: "Só vale com uma caixa de produto na fileira e no nível certos." },
          },
          PARKING,
        ],
      },
    ],
  },
];

/* ------------------------------------------------- RoboMission 2026 */

const RM_BASE = { category: "RoboMission", season: 2026, seconds: 120, name: "Mesa 2026" } as const;

const RM: WroGame[] = [
  {
    ...RM_BASE,
    id: "rm-2026-elementary",
    group: "Elementary",
    title: "Robot Rockstars",
    summary: "Monte o palco: cabos, instrumentos e notas na pauta.",
    max: 255,
    rulesUrl: `${RULES}/WRO-2026-RoboMission-Elementary-Game-Rules.pdf`,
    sections: [
      {
        id: "som",
        title: "Ligar o som",
        lines: [
          {
            id: "cabos",
            label: "Cabos",
            count: 2,
            states: [
              { id: "total", label: "Todo na área, em pé", points: 15 },
              { id: "parcial", label: "Em parte ou deitado", points: 5 },
            ],
          },
        ],
      },
      {
        id: "show",
        title: "Preparar o show",
        lines: [
          {
            id: "microfone",
            label: "Microfone",
            count: 1,
            states: [
              { id: "total", label: "Todo na área, em pé", points: 20 },
              { id: "parcial", label: "Em parte ou deitado", points: 10 },
            ],
          },
          { id: "instrumentos", label: "Instrumentos nos bastidores", count: 3, states: [{ id: "total", label: "Todo na área", points: 15 }] },
        ],
      },
      {
        id: "musica",
        title: "Tocar a música",
        lines: [
          {
            id: "notas",
            label: "Notas na cor certa",
            count: 6,
            states: [
              { id: "total", label: "Toda na área, em pé", points: 20 },
              { id: "parcial", label: "Em parte ou deitada", points: 10 },
            ],
          },
        ],
      },
      {
        id: "bonus",
        title: "Bônus",
        text: "Sem dano e sem sair do lugar.",
        lines: [
          one("clave", "Clave intacta", 10),
          { id: "caixas-som", label: "Caixas de som intactas", count: 2, states: [{ id: "ok", label: "Intacta", points: 10 }] },
          one("amplificador", "Amplificador intacto", 10),
        ],
      },
    ],
  },
  {
    ...RM_BASE,
    id: "rm-2026-junior",
    group: "Junior",
    title: "Heritage Heroes",
    summary: "Receba visitantes, reconstrua torres e leve os artefatos ao museu.",
    max: 230,
    rulesUrl: `${RULES}/WRO-2026-RoboMission-Junior-Game-Rules.pdf`,
    sections: [
      {
        id: "visitantes",
        title: "Visitantes",
        lines: [
          {
            id: "visitantes",
            label: "Visitantes na área da sua cor",
            count: 4,
            states: [
              { id: "total", label: "Todo na área, em pé", points: 10 },
              { id: "parcial", label: "Em parte ou deitado", points: 5 },
            ],
          },
        ],
      },
      {
        id: "torres",
        title: "Torres",
        lines: [
          {
            id: "vermelhas",
            label: "Torres vermelhas",
            count: 2,
            states: [
              { id: "total", label: "Toda na área, em pé", points: 15 },
              { id: "parcial", label: "Em parte, em pé", points: 10 },
            ],
          },
          {
            id: "amarelas",
            label: "Torres amarelas com o topo encaixado",
            count: 2,
            states: [
              { id: "total", label: "Base toda na área", points: 25 },
              { id: "parcial", label: "Base em parte na área", points: 15 },
            ],
          },
        ],
      },
      {
        id: "museu",
        title: "Museu",
        lines: [
          {
            id: "artefatos",
            label: "Artefatos no lugar da sua cor",
            count: 4,
            states: [
              { id: "total", label: "Todo na área, em pé", points: 15 },
              { id: "parcial", label: "Em parte ou deitado", points: 5 },
            ],
          },
        ],
      },
      {
        id: "sujeira",
        title: "Limpeza",
        lines: [{ id: "sujeira", label: "Partículas fora do calçamento", count: 10, states: [{ id: "fora", label: "Fora", points: 2 }] }],
      },
      {
        id: "bonus",
        title: "Bônus",
        text: "Sem dano e sem sair do lugar.",
        lines: [
          { id: "barreiras", label: "Barreiras intactas", count: 2, states: [{ id: "ok", label: "Intacta", points: 10 }] },
          one("papagaio", "Papagaio intacto", 10),
        ],
      },
    ],
  },
  {
    ...RM_BASE,
    id: "rm-2026-senior",
    group: "Senior",
    title: "Mosaic Masters",
    summary: "Entregue as ferramentas, monte o mosaico e distribua o cimento.",
    max: 233,
    rulesUrl: `${RULES}/WRO-2026-RoboMission-Senior-Game-Rules.pdf`,
    sections: [
      {
        id: "ferramentas",
        title: "Ferramentas",
        lines: [
          ["retangular", "Desempenadeira retangular na área dos patrocinadores"],
          ["tigela", "Tigela de cimento no estacionamento"],
          ["colher", "Colher de pedreiro na área de largada"],
        ].map(([id, label]) => ({
          id,
          label,
          count: 1,
          states: [
            { id: "total", label: "Toda na área", points: 15 },
            { id: "parcial", label: "Em parte", points: 5 },
          ],
        })),
      },
      {
        id: "mosaico",
        title: "Mosaico",
        lines: [
          {
            id: "pecas",
            label: "Peças no quadro",
            hint: "Só uma peça pontua em cada espaço.",
            count: 12,
            states: [
              { id: "certa", label: "Cor certa e plana", points: 10 },
              { id: "errada", label: "Cor errada ou torta", points: 5 },
            ],
          },
        ],
      },
      {
        id: "cimento",
        title: "Cimento",
        lines: [{ id: "cimento", label: "Elementos na área da sua cor", count: 40, states: [{ id: "total", label: "Todo na área", points: 1 }] }],
      },
      {
        id: "bonus",
        title: "Bônus",
        lines: [
          { id: "barreiras", label: "Barreiras sem dano e dentro da área cinza", count: 4, states: [{ id: "ok", label: "Ok", points: 7 }] },
        ],
      },
    ],
  },
];

export const GAMES: WroGame[] = [...FE, ...RM];
export const DEFAULT_GAME = GAMES[0].id;
export const gameById = (id: unknown) => GAMES.find((g) => g.id === id);

/** Documentação de engenharia da Future Engineers 2027: cinco critérios, 20 pontos cada. */
export const DOC_CRITERIA = [
  "Mecânica, mobilidade e manipulação",
  "Energia, eletrônica e sensores",
  "Software, navegação e percepção",
  "Integração, testes e decisões de engenharia",
  "Reprodutibilidade, documentação e repositório",
] as const;

export const DOC_LEVELS = [
  { value: 20, label: "A" },
  { value: 15, label: "B" },
  { value: 10, label: "C" },
  { value: 0, label: "D" },
] as const;
