/**
 * Jogos do Pontuador da WRO, em dados puros. A conta fica em `scoring.ts`.
 *
 * Cada linha é um grupo de objetos iguais (`count`) que cai em estados que não
 * se somam (`states`): uma caixa está toda na bancada, parte dela na bancada ou
 * em pé no tapete, nunca em dois ao mesmo tempo. Uma linha de sim/não é
 * `count: 1` com um estado só.
 *
 * Fontes: WRO-2027-Future-Engineers-Game-Rules.pdf e
 * WRO-{2026,2025}-RoboMission-{Elementary,Junior,Senior}-Game-Rules.pdf e
 * WRO-2024-RoboMission-{Elementary,Junior,Senior}.pdf e
 * WRO-{2024,2025,2026}-Future-Engineers-Self-Driving-Cars-General-Rules.pdf.
 * A RoboSports é um jogo entre duas equipes e fica em `robosports.ts`.
 */

export type ScoreState = {
  id: string;
  label: string;
  points: number;
  /** O estado só vale com esta quantidade em outra linha (ex.: 3 voltas completas). */
  needs?: { line: string; min?: number; max?: number };
};

export type ScoreLine = {
  id: string;
  label: string;
  hint?: string;
  count: number;
  states: ScoreState[];
  /** Só vale se uma destas linhas tiver ao menos `min` objetos (padrão 1) nos estados. `"any"` = qualquer outro ponto. */
  requires?: "any" | { line: string; states: string[]; text: string; min?: number };
};

export type ScoreSection = { id: string; title: string; text?: string; lines: ScoreLine[] };

export type WroGame = {
  id: string;
  category: "Future Engineers" | "RoboMission";
  season: 2024 | 2025 | 2026 | 2027;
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

/* ------------------------------------------- RoboMission 2024 a 2026 */

const RM_BASE = { category: "RoboMission", season: 2026, seconds: 120, name: "Mesa 2026" } as const;
const RM_2025 = { ...RM_BASE, season: 2025, name: "Mesa 2025" } as const;
const RM_2024 = { ...RM_BASE, season: 2024, name: "Mesa 2024" } as const;

/** Objeto que vale mais todo dentro da área e menos em parte. */
const inside = (total: number, partial: number, totalLabel = "Todo na área", partialLabel = "Em parte"): ScoreState[] => [
  { id: "total", label: totalLabel, points: total },
  { id: "parcial", label: partialLabel, points: partial },
];
const intact = (id: string, label: string, count: number, points: number): ScoreLine => ({ id, label, count, states: [{ id: "ok", label: "Intacto", points }] });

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

const RM_OLD: WroGame[] = [
  {
    ...RM_2025,
    id: "rm-2025-elementary",
    group: "Elementary",
    title: "Satellites at Work",
    summary: "Abasteça e lance o foguete, ponha os satélites em órbita e recolha o lixo espacial.",
    max: 155,
    rulesUrl: `${RULES}/WRO-2025-RoboMission-Elementary-Game-Rules.pdf`,
    sections: [
      {
        id: "foguete",
        title: "Foguete",
        lines: [
          { id: "combustivel", label: "Combustível na área do foguete", count: 1, states: inside(10, 5, "Todo na área", "Só tocando") },
          { id: "lancamento", label: "Foguete no trilho", count: 1, states: inside(15, 5, "Passou da 2ª marca", "Passou só da 1ª") },
        ],
      },
      {
        id: "satelites",
        title: "Satélites",
        lines: [
          { id: "satelites", label: "Satélites em órbita", hint: "Só o melhor satélite de cada órbita conta.", count: 4, states: inside(20, 5, "Todo na órbita da sua cor", "Em parte ou na cor errada") },
        ],
      },
      {
        id: "lixo",
        title: "Lixo espacial",
        lines: [{ id: "lixo", label: "Peças tocando a área de largada", count: 3, states: [{ id: "ok", label: "Recolhida", points: 10 }] }],
      },
      {
        id: "bonus",
        title: "Bônus",
        text: "Sem dano e sem sair do lugar.",
        lines: [intact("astronautas", "Astronautas", 2, 5), one("barreira", "Barreira intacta", 10)],
      },
    ],
  },
  {
    ...RM_2025,
    id: "rm-2025-junior",
    group: "Junior",
    title: "Mars Exploration",
    summary: "Recupere o drone, ajude o rover e leve amostras e água para a base em Marte.",
    max: 166,
    rulesUrl: `${RULES}/WRO-2025-RoboMission-Junior-Game-Rules.pdf`,
    sections: [
      {
        id: "resgate",
        title: "Drone e rover",
        lines: [
          { id: "drone", label: "Drone na área de largada", count: 1, states: inside(10, 5, "Todo na área", "Só tocando") },
          one("rover", "Painel solar aberto, com o rover ainda na área", 10),
        ],
      },
      {
        id: "pesquisa",
        title: "Pesquisa",
        lines: [
          { id: "amostras", label: "Amostras nos laboratórios", hint: "Só uma amostra pontua em cada laboratório.", count: 4, states: inside(15, 10, "Toda no laboratório da sua cor", "Tocando um laboratório ou na cor errada") },
        ],
      },
      {
        id: "agua",
        title: "Água e terreno",
        lines: [
          { id: "tanques", label: "Tanques de água na caixa", count: 2, states: [{ id: "ok", label: "Na caixa", points: 20 }] },
          one("terreno", "Robô todo na área depois do terreno difícil", 12),
        ],
      },
      {
        id: "bonus",
        title: "Bônus",
        text: "Sem dano e sem sair do lugar.",
        lines: [intact("barreiras", "Barreiras", 2, 8), intact("rochas", "Rochas", 6, 3)],
      },
    ],
  },
  {
    ...RM_2025,
    id: "rm-2025-senior",
    group: "Senior",
    title: "Rocket Assembly",
    summary: "Monte o foguete, una as seções, carregue e confira os sistemas antes de fechar.",
    max: 158,
    rulesUrl: `${RULES}/WRO-2025-RoboMission-Senior-Game-Rules.pdf`,
    sections: [
      {
        id: "montagem",
        title: "Montagem",
        lines: [
          { id: "nariz", label: "Partes do nariz do foguete, em pé", count: 2, states: inside(10, 5, "Na área da cor certa", "Na área da cor errada") },
          { id: "parafusos", label: "Parafusos nas áreas de integração", count: 4, states: inside(12, 5, "Todo na área, cor certa", "Em parte ou na cor errada") },
          { id: "carga", label: "Carga no foguete", count: 1, states: inside(28, 14, "Toda na área, posição certa", "Em parte ou posição errada") },
        ],
      },
      {
        id: "sistemas",
        title: "Sistemas e escotilhas",
        lines: [
          { id: "bandeiras", label: "Bandeiras do console em pé", count: 2, states: [{ id: "ok", label: "Toda em pé", points: 15 }] },
          one("amarela", "Escotilha amarela toda na área amarela", 9),
          one("vermelha", "Escotilha vermelha tocando o retângulo vermelho", 9),
        ],
      },
      { id: "bonus", title: "Bônus", text: "Sem dano e sem sair do lugar.", lines: [intact("barreiras", "Barreiras", 2, 7)] },
    ],
  },
  {
    ...RM_2024,
    id: "rm-2024-elementary",
    group: "Elementary",
    title: "Sustainable Farming",
    summary: "Separe os vegetais, regue a plantação e prepare a terra.",
    max: 142,
    rulesUrl: `${RULES}/WRO-2024-RoboMission-Elementary.pdf`,
    sections: [
      {
        id: "colheita",
        title: "Colheita",
        lines: [
          { id: "vermelhos", label: "Vegetais vermelhos no mercado", count: 4, states: inside(11, 4) },
          { id: "amarelos", label: "Vegetais amarelos na compostagem", count: 4, states: inside(11, 4) },
        ],
      },
      {
        id: "plantio",
        title: "Água e plantio",
        lines: [
          { id: "agua", label: "Quadrados verdes com água", hint: "O vegetal verde precisa continuar no quadrado.", count: 3, states: [{ id: "ok", label: "Regado", points: 10 }] },
          { id: "terra", label: "Blocos de terra fora dos quadrados", count: 3, states: [{ id: "ok", label: "Fora", points: 3 }] },
        ],
      },
      { id: "bonus", title: "Bônus", text: "Sem dano e sem sair do lugar.", lines: [one("galinha", "Galinha intacta", 3), intact("cercas", "Cercas", 4, 3)] },
    ],
  },
  {
    ...RM_2024,
    id: "rm-2024-junior",
    group: "Junior",
    title: "Green City",
    summary: "Crie parques, leve verde para as casas e carregue as bicicletas elétricas.",
    max: 120,
    rulesUrl: `${RULES}/WRO-2024-RoboMission-Junior.pdf`,
    sections: [
      {
        id: "parques",
        title: "Parques",
        lines: [
          { id: "parques", label: "Lagos e plantas nos parques", hint: "Cada parque conta um lago e duas plantas.", count: 6, states: inside(8, 4) },
        ],
      },
      {
        id: "casas",
        title: "Casas",
        lines: [
          { id: "kits", label: "Kits verdes nas casas", hint: "Um por casa.", count: 3, states: inside(8, 4) },
          one("porta", "Kit dentro da casa, com a porta fechada", 8),
        ],
      },
      {
        id: "energia",
        title: "Energia",
        lines: [
          { id: "bicicletas", label: "Bicicletas na área de recarga A", count: 2, states: [{ id: "ok", label: "Toda na área", points: 7 }] },
          { id: "cabo", label: "Cabo na área de recarga B", count: 1, states: inside(11, 5, "Todo na área", "Só tocando") },
        ],
      },
      { id: "bonus", title: "Bônus", text: "Sem dano e sem sair do lugar.", lines: [intact("predios", "Prédios", 2, 3), intact("cercas", "Cercas", 3, 3)] },
    ],
  },
  {
    ...RM_2024,
    id: "rm-2024-senior",
    group: "Senior",
    title: "Force of Nature",
    summary: "Depois do terremoto: reconstrua casas, limpe os destroços e conserte os canos.",
    max: 145,
    rulesUrl: `${RULES}/WRO-2024-RoboMission-Senior.pdf`,
    sections: [
      {
        id: "casas",
        title: "Casas",
        lines: [
          {
            id: "casas",
            label: "Casas por altura",
            hint: "O primeiro andar precisa estar todo na área da sua cor. Uma casa por área.",
            count: 4,
            states: [
              { id: "a4-cor", label: "4 andares, todos da cor da área", points: 22 },
              { id: "a4", label: "4 andares", points: 14 },
              { id: "a3", label: "3 andares", points: 10 },
              { id: "a2", label: "2 andares", points: 6 },
              { id: "a1", label: "1 andar", points: 3 },
            ],
          },
        ],
      },
      {
        id: "cidade",
        title: "Cidade",
        lines: [
          {
            id: "destrocos",
            label: "Destroços",
            count: 4,
            states: [
              { id: "coleta", label: "Tocando a área de coleta", points: 5 },
              { id: "fora", label: "Só fora da área colorida", points: 2 },
            ],
          },
          { id: "canos", label: "Canos consertados", count: 2, states: [{ id: "ok", label: "Partes se tocando", points: 8 }] },
        ],
      },
      { id: "bonus", title: "Bônus", text: "Sem dano e sem sair do lugar.", lines: [intact("barreiras", "Barreiras", 3, 7)] },
    ],
  },
];

/* ------------------------------ Future Engineers 2024 a 2026: carro autônomo */

const LAPS = (min: number, text: string): ScoreLine["requires"] => ({ line: "voltas", states: ["volta"], min, text });
const THREE = LAPS(3, "Só vale depois das três voltas.");

const DRIVING: ScoreSection = {
  id: "percurso",
  title: "Percurso",
  text: "Cada volta tem 8 seções. A seção de chegada e a seguinte não contam no fim.",
  lines: [
    { id: "secoes", label: "Seções percorridas no sentido da prova", count: 24, states: [{ id: "ok", label: "Seção", points: 1 }] },
    { id: "voltas", label: "Voltas completas", count: 3, states: [{ id: "volta", label: "Volta", points: 1 }] },
    one("parada", "Parou na seção de chegada depois das três voltas", 3, { requires: THREE }),
  ],
};

const SIGNS: ScoreSection = {
  id: "sinais",
  title: "Sinais de trânsito",
  text: "Pilar vermelho: passe pela direita. Pilar verde: pela esquerda.",
  lines: [
    {
      id: "sinais",
      label: "Como ficaram os sinais",
      count: 1,
      states: [
        { id: "completo", label: "3 voltas, nenhum movido", points: 10, needs: { line: "voltas", min: 3 } },
        { id: "completo-movido", label: "3 voltas, algum movido", points: 8, needs: { line: "voltas", min: 3 } },
        { id: "parcial", label: "1 ou 2 voltas, nenhum movido", points: 4, needs: { line: "voltas", min: 1, max: 2 } },
        { id: "parcial-movido", label: "1 ou 2 voltas, algum movido", points: 2, needs: { line: "voltas", min: 1, max: 2 } },
      ],
    },
  ],
};

const PARK: ScoreLine = { id: "vaga", label: "Estacionou na vaga", count: 1, states: inside(15, 7, "Todo na vaga, paralelo", "Em parte ou torto"), requires: THREE };

const carGames = (season: 2024 | 2025 | 2026): WroGame[] => {
  const base = {
    category: "Future Engineers",
    season,
    group: "Carro autônomo",
    seconds: 180,
    repairHalves: true,
    rulesUrl: `${RULES}/WRO-${season}-Future-Engineers-Self-Driving-Cars-General-Rules.pdf`,
  } as const;
  const extra: ScoreSection =
    season === 2024
      ? {
          id: "final",
          title: "Última volta e vaga",
          lines: [one("direcao", "Terceira volta no sentido que o último sinal pediu", 15, { hint: "Último sinal vermelho: o carro inverte o sentido.", requires: THREE }), PARK],
        }
      : {
          id: "final",
          title: "Vaga",
          lines: [
            one("largada", "Largou de dentro da vaga", 7, season === 2026 ? { hint: "Precisa completar ao menos uma volta.", requires: LAPS(1, "Só vale com uma volta completa.") } : {}),
            PARK,
          ],
        };
  return [
    { ...base, id: `fe-${season}-open`, name: "Open Challenge", title: "Open Challenge", summary: "Três voltas sozinho, com as paredes internas sorteadas.", max: 30, sections: [DRIVING] },
    {
      ...base,
      id: `fe-${season}-obstacle`,
      name: "Obstacle Challenge",
      title: "Obstacle Challenge",
      summary: "Três voltas desviando dos sinais de trânsito e, no fim, a vaga.",
      max: season === 2024 ? 70 : 62,
      sections: [DRIVING, SIGNS, extra],
    },
  ];
};

export const GAMES: WroGame[] = [...FE, ...RM, ...RM_OLD, ...carGames(2026), ...carGames(2025), ...carGames(2024)];
export const gamesOf = (season: number) => GAMES.filter((g) => g.season === season);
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
