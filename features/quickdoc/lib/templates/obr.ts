/**
 * Modelos da OBR. Os do Resgate seguem o Manual de Regras e Instruções da
 * Robótica de Resgate, Presencial/Nacional 2026 v1.0; as páginas citadas são
 * dele. Os da Artística usam só as regras que valem nas duas etapas de 2026.
 *
 * `hint`, `points` e `requirement` orientam quem preenche e não vão para o papel.
 */
import type { DocField, DocTemplate } from "@/features/quickdoc/types";
import { HAZARD_DEFS } from "@/features/leagues/obr/score/lib/scoring";

const nivel = (width: "half" | "third" = "third"): DocField => ({ id: "nivel", type: "select", label: "Nível", options: ["Nível 1", "Nível 2"], width });

const integrantes: DocField = {
  id: "integrantes",
  type: "table",
  label: "Integrantes",
  blankRows: 4,
  initialRows: 4,
  addLabel: "Adicionar integrante",
  columns: [
    { id: "nome", label: "Nome", weight: 1.6 },
    { id: "funcao", label: "Função", weight: 1.3 },
    { id: "fez", label: "O que fez no projeto", weight: 2.6, multiline: true },
  ],
};

export const relatorioDeEvolucao: DocTemplate = {
  id: "obr-relatorio-de-evolucao",
  title: "Relatório de Evolução do Robô",
  description: "O documento técnico obrigatório da Nacional, com os cinco eixos que os juízes avaliam.",
  icon: "book",
  category: "engenharia",
  modalities: ["obr"],
  track: "resgate",
  deliverable: true,
  requirement: {
    summary: "10% da nota final, até 15 páginas",
    detail: "Obrigatório na Nacional: um PDF único, enviado pelo formulário oficial, com até 15 páginas. Em 2026, o prazo foi 10 de novembro (p. 64 e 65). Confira a data da sua temporada.",
    maxPages: 15,
  },
  sources: ["robot", "docs", "sim"],
  keywords: ["relatório", "evolução", "robô", "diário", "nacional", "engenharia", "juízes", "15 páginas", "caderno"],
  signatures: [],
  sections: [
    {
      id: "equipe",
      title: "Organização, equipe e histórico",
      points: 12,
      hint: "Quem é a equipe, quem faz o quê, como o tempo foi planejado e o que veio de anos anteriores.",
      fields: [
        nivel(),
        { id: "escola", type: "text", label: "Escola ou instituição", width: "third" },
        { id: "estado", type: "text", label: "Cidade e estado", width: "third" },
        integrantes,
        {
          id: "cronograma",
          type: "table",
          label: "Cronograma",
          blankRows: 6,
          initialRows: 4,
          addLabel: "Adicionar etapa",
          columns: [
            { id: "periodo", label: "Período", weight: 1 },
            { id: "planejado", label: "Planejado", weight: 2.2, multiline: true },
            { id: "realizado", label: "Realizado", weight: 2.2, multiline: true },
          ],
        },
        {
          id: "legado",
          type: "table",
          label: "O que veio de edições anteriores",
          optional: true,
          blankRows: 4,
          initialRows: 2,
          columns: [
            { id: "item", label: "Peça, código ou ideia", weight: 1.6 },
            { id: "destino", label: "Reaproveitado, adaptado ou descartado", weight: 1.4 },
            { id: "motivo", label: "Por quê", weight: 2.4, multiline: true },
          ],
        },
      ],
    },
    {
      id: "hardware",
      title: "Montagem física e hardware",
      points: 24,
      hint: "Fotos nítidas do robô inteiro, o motivo de cada componente, o que foi descartado e a documentação técnica.",
      fields: [
        { id: "fotos", type: "images", label: "Fotos do robô", max: 6, blankBoxes: 2 },
        {
          id: "componentes",
          type: "table",
          label: "Componentes",
          blankRows: 8,
          initialRows: 4,
          addLabel: "Adicionar componente",
          columns: [
            { id: "componente", label: "Componente", weight: 1.7 },
            { id: "qtd", label: "Qtd.", weight: 0.5 },
            { id: "motivo", label: "Por que escolhemos", weight: 3.2, multiline: true },
          ],
        },
        {
          id: "descartes",
          type: "table",
          label: "Peças e versões descartadas",
          blankRows: 4,
          initialRows: 2,
          columns: [
            { id: "peca", label: "Peça ou versão", weight: 1.4 },
            { id: "erro", label: "O que deu errado", weight: 2.2, multiline: true },
            { id: "troca", label: "O que ficou no lugar", weight: 1.8, multiline: true },
          ],
        },
        { id: "esquemas", type: "images", label: "Esquemas, circuitos e CAD", max: 6, blankBoxes: 2 },
      ],
    },
    {
      id: "programacao",
      title: "Programação e arquitetura do código",
      points: 24,
      hint: "Linguagem, algoritmos em destaque e trechos do código antigo ao lado do novo.",
      fields: [
        { id: "linguagem", type: "text", label: "Linguagem e plataforma", placeholder: "Ex.: C++ no Arduino Mega" },
        { id: "linguagemMotivo", type: "textarea", label: "Por que essa linguagem", rows: 2, blankLines: 2 },
        {
          id: "algoritmos",
          type: "table",
          label: "Algoritmos em destaque",
          blankRows: 5,
          initialRows: 3,
          addLabel: "Adicionar algoritmo",
          columns: [
            { id: "nome", label: "Algoritmo", weight: 1.3 },
            { id: "onde", label: "Onde atua", weight: 1.3 },
            { id: "como", label: "Como funciona", weight: 3, multiline: true },
          ],
        },
        { id: "fluxo", type: "images", label: "Fluxograma ou máquina de estados", optional: true, max: 2 },
        { id: "antes", type: "textarea", code: true, label: "Código antigo", rows: 6, blankLines: 6 },
        { id: "depois", type: "textarea", code: true, label: "Código novo", rows: 6, blankLines: 6 },
        { id: "mudanca", type: "textarea", label: "O que mudou e por quê", rows: 3, blankLines: 3 },
        { id: "antes2", type: "textarea", code: true, label: "Outro trecho antigo", optional: true, rows: 5, blankLines: 5 },
        { id: "depois2", type: "textarea", code: true, label: "Outro trecho novo", optional: true, rows: 5, blankLines: 5 },
      ],
    },
    {
      id: "desafios",
      title: "Desafios, problemas e soluções",
      points: 24,
      hint: "Problemas reais de pista, como luz, tração na rampa, desnível e vítimas falsas. Mostre como a equipe chegou à causa.",
      fields: [
        {
          id: "problemas",
          type: "table",
          label: "Problemas de pista",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar problema",
          columns: [
            { id: "problema", label: "O que acontecia", weight: 1.8, multiline: true },
            { id: "causa", label: "Causa", weight: 1.8, multiline: true },
            { id: "solucao", label: "Solução", weight: 1.8, multiline: true },
            { id: "resultado", label: "Resultado", weight: 1.4, multiline: true },
          ],
        },
        { id: "investigacao", type: "textarea", label: "Como investigamos", rows: 3, blankLines: 4 },
        { id: "provas", type: "images", label: "Gráficos e fotos dos testes", optional: true, max: 6, blankBoxes: 2 },
      ],
    },
    {
      id: "evolucao",
      title: "Evolução da Estadual para a Nacional",
      points: 12,
      hint: "Tempo de percurso, reforços e estratégia na sala de resgate, com números das duas etapas.",
      fields: [
        {
          id: "comparativo",
          type: "table",
          label: "Antes e depois",
          presetRows: [{ item: "Tempo de percurso" }, { item: "Pontuação na arena" }, { item: "Estrutura e elétrica" }, { item: "Vítimas resgatadas" }],
          addLabel: "Adicionar comparação",
          columns: [
            { id: "item", label: "O quê", weight: 1.5 },
            { id: "estadual", label: "Na Estadual", weight: 2, multiline: true },
            { id: "nacional", label: "Para a Nacional", weight: 2, multiline: true },
          ],
        },
        { id: "sala", type: "textarea", label: "Estratégia na sala de resgate", rows: 3, blankLines: 4 },
      ],
    },
  ],
};

export const conteudoDoPoster: DocTemplate = {
  id: "obr-conteudo-do-poster",
  title: "Conteúdo do Pôster",
  description: "Textos e imagens que os juízes procuram no pôster, prontos para diagramar.",
  icon: "poster",
  category: "comunicacao",
  modalities: ["obr"],
  track: "resgate",
  requirement: {
    summary: "10% da nota final, 36 pontos",
    detail: "Esta ficha reúne o conteúdo; a arte sai no modelo oficial ou no layout da equipe. O pôster é retrato, 90 × 120 cm: PDF pelo formulário e impresso no credenciamento (p. 66).",
  },
  sources: ["robot", "docs"],
  keywords: ["pôster", "poster", "banner", "cartaz", "nacional", "90x120", "credenciamento"],
  signatures: [],
  sections: [
    {
      id: "equipe",
      title: "Equipe",
      fields: [
        nivel("half"),
        { id: "estado", type: "text", label: "Estado", width: "half" },
        { ...integrantes, columns: [{ id: "nome", label: "Nome", weight: 1.6 }, { id: "funcao", label: "Função", weight: 2 }] } as DocField,
        { id: "fotosEquipe", type: "images", label: "Fotos dos integrantes e da Estadual", max: 6, blankBoxes: 2 },
        { id: "resultados", type: "textarea", label: "Resultados e prêmios anteriores", rows: 3, blankLines: 3 },
      ],
    },
    {
      id: "robo",
      title: "Estrutura do robô",
      hint: "A imagem precisa mostrar onde fica cada sensor, atuador e motor.",
      fields: [
        { id: "fotosRobo", type: "images", label: "Imagens do robô", max: 4, blankBoxes: 2 },
        {
          id: "componentes",
          type: "table",
          label: "Sensores, atuadores e motores",
          blankRows: 6,
          initialRows: 4,
          columns: [
            { id: "componente", label: "Componente", weight: 1.6 },
            { id: "posicao", label: "Onde fica", weight: 1.3 },
            { id: "uso", label: "Para que serve", weight: 2.4, multiline: true },
          ],
        },
        { id: "mecanismo", type: "textarea", label: "Mecanismo ou solução exclusiva", rows: 3, blankLines: 4 },
      ],
    },
    {
      id: "programacao",
      title: "Programação",
      fields: [
        { id: "linguagem", type: "text", label: "Linguagem e plataforma" },
        { id: "fluxo", type: "images", label: "Fluxograma ou diagrama de blocos", max: 2 },
        { id: "pseudo", type: "textarea", code: true, label: "Pseudocódigo do trecho mais importante", optional: true, rows: 6, blankLines: 6 },
      ],
    },
    {
      id: "projeto",
      title: "Características do projeto",
      fields: [
        { id: "navegacao", type: "textarea", label: "Estratégia de navegação", rows: 3, blankLines: 3 },
        { id: "resgate", type: "textarea", label: "Estratégia de resgate", rows: 3, blankLines: 3 },
        {
          id: "inovacoes",
          type: "table",
          label: "Principais inovações",
          blankRows: 4,
          initialRows: 2,
          columns: [
            { id: "inovacao", label: "Inovação", weight: 1.8 },
            { id: "parte", label: "Hardware ou software", weight: 1 },
            { id: "ganho", label: "O que melhorou", weight: 2.2, multiline: true },
          ],
        },
      ],
    },
    {
      id: "formato",
      title: "Antes de mandar para a gráfica",
      fields: [
        {
          id: "formato",
          type: "checklist",
          label: "Antes de mandar para a gráfica",
          columns: 2,
          items: [
            { id: "retrato", label: "Retrato, 90 cm de largura por 120 cm de altura" },
            { id: "fundo", label: "Cor de fundo do modelo oficial mantida" },
            { id: "logos", label: "Logotipos da OBR e dos patrocinadores" },
            { id: "pdf", label: "PDF enviado pelo formulário oficial" },
            { id: "impresso", label: "Impresso, para entregar no credenciamento" },
            { id: "imagem", label: "Uso da imagem dos integrantes autorizado" },
          ],
        },
      ],
    },
  ],
};

export const preparoParaEntrevista: DocTemplate = {
  id: "obr-preparo-para-entrevista",
  title: "Preparo para a Entrevista Técnica",
  description: "Os sete critérios dos juízes, com a prova que a equipe vai mostrar e quem explica.",
  icon: "mic",
  category: "competicao",
  modalities: ["obr"],
  track: "resgate",
  requirement: {
    summary: "Obrigatória, vale para os prêmios extras",
    detail: "Os juízes dão de 0 a 10 em cada critério. O questionário prévio é on-line e obrigatório; em 2026, fechou em 15 de novembro (p. 63).",
  },
  keywords: ["entrevista", "juízes", "questionário", "maker", "inovação", "robustez", "prêmio", "ensaio"],
  signatures: [],
  sections: [
    {
      id: "criterios",
      title: "Critérios",
      hint: "Anote uma prova concreta para cada critério: foto, peça, trecho de código, número. A nota do ensaio é da própria equipe.",
      fields: [
        {
          id: "criterios",
          type: "table",
          label: "Critérios",
          presetRows: [
            { criterio: "Dedicação da equipe" },
            { criterio: "Técnicas de inovação" },
            { criterio: "Robustez e design" },
            { criterio: "Técnica de programação e segurança" },
            { criterio: "Aplicação da cultura maker" },
            { criterio: "Estratégia de resgate aplicada" },
            { criterio: "Responsabilidade social e divulgação científica" },
          ],
          columns: [
            { id: "criterio", label: "Critério", weight: 1.5 },
            { id: "prova", label: "O que vamos mostrar", weight: 2.8, multiline: true },
            { id: "quem", label: "Quem explica", weight: 1 },
            { id: "nota", label: "Ensaio (0 a 10)", type: "number", weight: 0.8 },
          ],
        },
      ],
    },
    {
      id: "perguntas",
      title: "Perguntas para treinar",
      hint: "Os juízes avaliam cada estudante e o grupo. Todos precisam saber responder sobre o código e a montagem.",
      fields: [
        {
          id: "perguntas",
          type: "table",
          label: "Perguntas para treinar",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar pergunta",
          columns: [
            { id: "pergunta", label: "Pergunta", weight: 2, multiline: true },
            { id: "resposta", label: "Resposta curta", weight: 2.6, multiline: true },
            { id: "quem", label: "Quem", weight: 0.9 },
          ],
        },
      ],
    },
    {
      id: "levar",
      title: "Para a sala",
      fields: [
        {
          id: "levar",
          type: "checklist",
          label: "Para a sala",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "robo", label: "Robô" },
            { id: "relatorio", label: "Relatório de Evolução impresso" },
            { id: "pecas", label: "Mostruário de peças" },
            { id: "codigo", label: "Código aberto, no ponto que vamos explicar" },
            { id: "questionario", label: "Questionário prévio enviado" },
            { id: "gravar", label: "Todos sabem que não pode gravar áudio ou vídeo" },
          ],
        },
      ],
    },
  ],
};

export const fichaTecnicaDoRobo: DocTemplate = {
  id: "obr-ficha-tecnica-do-robo",
  title: "Ficha técnica do robô",
  description: "Medidas, componentes e tudo o que a inspeção confere, em uma folha.",
  icon: "bot",
  category: "engenharia",
  modalities: ["obr"],
  track: "resgate",
  sources: ["robot"],
  keywords: ["ficha", "robô", "inspeção", "vistoria", "sensores", "motores", "laser", "datasheet", "componentes"],
  signatures: ["Capitão(ã)", "Co-capitão(ã)"],
  sections: [
    {
      id: "robo",
      title: "Robô",
      fields: [
        { id: "nome", type: "text", label: "Nome do robô", width: "third" },
        nivel(),
        { id: "controlador", type: "text", label: "Controlador", width: "third" },
        { id: "largura", type: "number", label: "Largura", unit: "cm", min: 0, width: "third" },
        { id: "comprimento", type: "number", label: "Comprimento", unit: "cm", min: 0, width: "third" },
        { id: "altura", type: "number", label: "Altura", unit: "cm", min: 0, width: "third" },
        { id: "peso", type: "number", label: "Peso", unit: "g", min: 0, width: "third" },
        { id: "locomocao", type: "text", label: "Locomoção", width: "third" },
        { id: "linguagem", type: "text", label: "Linguagem", width: "third" },
        { id: "foto", type: "images", label: "Foto", optional: true, max: 2 },
      ],
    },
    {
      id: "componentes",
      title: "Componentes",
      fields: [
        {
          id: "sensores",
          type: "table",
          label: "Sensores",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar sensor",
          columns: [
            { id: "sensor", label: "Sensor", weight: 1.4 },
            { id: "modelo", label: "Modelo", weight: 1.8 },
            { id: "posicao", label: "Onde fica", weight: 1.6 },
            { id: "uso", label: "Para que serve", weight: 2 },
          ],
        },
        {
          id: "componentes",
          type: "table",
          label: "Motores, rodas, energia e estrutura",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar componente",
          columns: [
            { id: "componente", label: "Componente", weight: 3 },
            { id: "qtd", label: "Qtd.", type: "number", weight: 0.6 },
            { id: "detalhe", label: "Detalhe", weight: 2.4 },
          ],
        },
        {
          id: "lasers",
          type: "table",
          label: "Lasers",
          optional: true,
          help: "Só valem as classes 1 e 2, e a equipe precisa levar a ficha técnica do sensor (p. 14).",
          blankRows: 2,
          initialRows: 1,
          columns: [
            { id: "sensor", label: "Sensor", weight: 2 },
            { id: "classe", label: "Classe", weight: 0.8 },
            { id: "ficha", label: "Ficha técnica impressa", type: "check", weight: 1 },
          ],
        },
      ],
    },
    {
      id: "inspecao",
      title: "Inspeção",
      hint: "Itens das páginas 13 a 15 do manual. Robô reprovado só compete depois de corrigir e passar de novo.",
      fields: [
        {
          id: "inspecao",
          type: "checklist",
          label: "Inspeção",
          items: [
            { id: "alca", label: "Alça para pegar o robô durante a rodada (obrigatória na Nacional)" },
            { id: "botao", label: "Um único botão de início, visível para o árbitro" },
            { id: "chave", label: "No máximo mais uma chave, só para cortar a energia" },
            { id: "radio", label: "Wi-Fi e outras comunicações desativadas, e sabemos provar" },
            { id: "bluetooth", label: "Bluetooth classe 2 ou 3, ou ZigBee, só entre controladores do próprio robô" },
            { id: "kit", label: "Nada vendido pronto para seguir linha ou resgatar" },
            { id: "circuitos", label: "Circuitos protegidos contra contato" },
            { id: "programa", label: "Cópia do programa à mão, se os juízes pedirem" },
          ],
        },
      ],
    },
  ],
};

export const calibracao: DocTemplate = {
  id: "obr-ficha-de-calibracao",
  title: "Ficha de calibração",
  description: "Leituras de cada sensor na luz da arena e os ajustes usados no programa.",
  icon: "gauge",
  category: "engenharia",
  modalities: ["obr"],
  track: "resgate",
  sources: ["robot"],
  keywords: ["calibração", "sensor", "branco", "preto", "verde", "prata", "limiar", "pid", "luz"],
  signatures: [],
  sections: [
    {
      id: "onde",
      title: "Onde e quando",
      hint: "Na rodada, calibre com o robô parado: ele não pode andar sozinho (p. 58).",
      fields: [
        { id: "arena", type: "text", label: "Arena", width: "third" },
        { id: "hora", type: "text", label: "Hora", placeholder: "09:40", width: "third" },
        { id: "bateria", type: "text", label: "Bateria", placeholder: "Ex.: 7,9 V", width: "third" },
        { id: "luz", type: "text", label: "Luz do local", placeholder: "Ex.: janela à esquerda, refletor no centro" },
      ],
    },
    {
      id: "cores",
      title: "Linha e cor",
      fields: [
        {
          id: "leituras",
          type: "table",
          label: "Linha e cor",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar sensor",
          columns: [
            { id: "sensor", label: "Sensor", weight: 1.8 },
            { id: "branco", label: "Branco" },
            { id: "preto", label: "Preto" },
            { id: "verde", label: "Verde" },
            { id: "prata", label: "Prata" },
            { id: "vermelho", label: "Vermelho" },
            { id: "limite", label: "Limite usado", weight: 1.1 },
          ],
        },
      ],
    },
    {
      id: "distancia",
      title: "Distância",
      fields: [
        {
          id: "distancias",
          type: "table",
          label: "Distância",
          optional: true,
          blankRows: 3,
          initialRows: 1,
          addLabel: "Adicionar sensor",
          columns: [
            { id: "sensor", label: "Sensor", weight: 1.8 },
            { id: "real", label: "Medida na régua", unit: "cm" },
            { id: "lida", label: "Lida", unit: "cm" },
            { id: "uso", label: "Usado para", weight: 1.8 },
          ],
        },
      ],
    },
    {
      id: "ajustes",
      title: "Ajustes do programa",
      fields: [
        {
          id: "ajustes",
          type: "table",
          label: "Ajustes do programa",
          presetRows: [{ nome: "Velocidade na linha" }, { nome: "Kp" }, { nome: "Ki" }, { nome: "Kd" }],
          addLabel: "Adicionar ajuste",
          columns: [
            { id: "nome", label: "Ajuste", weight: 1.4 },
            { id: "antes", label: "No último treino" },
            { id: "agora", label: "Agora" },
            { id: "obs", label: "Observação", weight: 1.8 },
          ],
        },
      ],
    },
  ],
};

export const cartaoDoCapitao: DocTemplate = {
  id: "obr-cartao-do-capitao",
  title: "Cartão do capitão",
  description: "O que levar na mão até a arena: procedimento de falha, Desafio Surpresa e conferência da nota.",
  icon: "id",
  category: "competicao",
  modalities: ["obr"],
  track: "resgate",
  keywords: ["capitão", "rodada", "falha de progresso", "desafio surpresa", "sorteio", "procedimento", "árbitro"],
  signatures: [],
  sections: [
    {
      id: "rodada",
      title: "Rodada",
      fields: [
        { id: "rodada", type: "text", label: "Rodada", width: "third" },
        { id: "arena", type: "text", label: "Arena", width: "third" },
        { id: "horario", type: "text", label: "Horário", width: "third" },
      ],
    },
    {
      id: "falha",
      title: "Depois de uma falha",
      hint: "Avise este procedimento ao árbitro antes da rodada. Só ele pode ser feito depois de uma Falha de Progresso (p. 15 e 59).",
      fields: [
        { id: "procedimento", type: "textarea", label: "Passos, em ordem", rows: 3, blankLines: 4, placeholder: "Desligar a chave\nPôr o robô atrás da linha do checkpoint\nLigar e apertar o botão" },
        { id: "pular", type: "textarea", label: "Quando pedir o próximo checkpoint", optional: true, rows: 2, blankLines: 2 },
      ],
    },
    {
      id: "surpresa",
      title: "Desafio Surpresa",
      hint: "O sorteio é 30 minutos antes da rodada, com o Juiz de Desafio. Quem se atrasa perde a chance naquela rodada (p. 48).",
      fields: [
        { id: "sorteio", type: "text", label: "Hora do sorteio", width: "half" },
        { id: "fazer", type: "select", label: "Vamos fazer?", options: ["Sim", "Não"], width: "half" },
        { id: "sorteado", type: "textarea", label: "O que foi sorteado", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "conferir",
      title: "Conferir",
      fields: [
        {
          id: "conferir",
          type: "checklist",
          label: "Conferir",
          allowAdd: true,
          items: [
            { id: "programa", label: "Programa certo carregado: depois da largada, não se troca" },
            { id: "bateria", label: "Bateria carregada" },
            { id: "radio", label: "Comunicação sem fio desativada" },
            { id: "aviso", label: "Procedimento de falha avisado ao árbitro" },
            { id: "nota", label: "Pontuação conferida antes de assinar (há 1 minuto)" },
          ],
        },
        { id: "comentario", type: "textarea", label: "Comentário para a folha de pontuação", optional: true, rows: 2, blankLines: 2, help: "Se algo não ficou claro, o capitão escreve na folha antes de assinar (p. 77)." },
      ],
    },
  ],
};

export const registroDeRodada: DocTemplate = {
  id: "obr-registro-de-rodada",
  title: "Registro de rodada",
  description: "Pontos, checkpoints, vítimas e cada falha, com causa e correção.",
  icon: "flag",
  category: "competicao",
  modalities: ["obr"],
  track: "resgate",
  sources: ["arena"],
  keywords: ["rodada", "round", "pontuação", "falha", "checkpoint", "vítima", "treino", "resgate", "arena"],
  signatures: [],
  sections: [
    {
      id: "rodada",
      title: "Rodada",
      fields: [
        { id: "rodada", type: "text", label: "Rodada", placeholder: "Treino 4 ou Rodada 2", width: "third" },
        { id: "arena", type: "text", label: "Arena", width: "third" },
        { id: "etapa", type: "select", label: "Regras", options: ["Regional e Estadual", "Nacional"], width: "third" },
        { id: "pontos", type: "number", label: "Pontuação", unit: "pts", min: 0, width: "third" },
        { id: "tempo", type: "text", label: "Tempo", placeholder: "4:12", width: "third" },
        { id: "falhas", type: "number", label: "Falhas de Progresso", min: 0, width: "third" },
        { id: "mapa", type: "images", label: "Arena montada", optional: true, max: 2 },
      ],
    },
    {
      id: "percurso",
      title: "Percurso",
      fields: [
        {
          id: "perigos",
          type: "table",
          label: "Elementos",
          presetRows: HAZARD_DEFS.map((h) => ({ elemento: h.label })),
          columns: [
            { id: "elemento", label: "Elemento", weight: 2.2 },
            { id: "arena", label: "Na arena", type: "number" },
            { id: "superou", label: "Superou", type: "number" },
            { id: "pontos", label: "Pontos", type: "number" },
          ],
        },
        {
          id: "checkpoints",
          type: "table",
          label: "Checkpoints",
          blankRows: 3,
          initialRows: 3,
          addLabel: "Adicionar checkpoint",
          columns: [
            { id: "cp", label: "Checkpoint", weight: 1.2 },
            { id: "ladrilhos", label: "Ladrilhos", type: "number" },
            { id: "tentativa", label: "Tentativa", type: "number" },
            { id: "pontos", label: "Pontos", type: "number" },
          ],
        },
      ],
    },
    {
      id: "resgate",
      title: "Sala de resgate e chegada",
      fields: [
        { id: "vivas", type: "number", label: "Vivas na área certa", min: 0, max: 2, width: "third" },
        { id: "mortas", type: "number", label: "Mortas na área certa", min: 0, max: 1, width: "third" },
        { id: "invertidas", type: "number", label: "Na área trocada", min: 0, max: 3, optional: true, width: "third" },
        { id: "surpresa", type: "select", label: "Desafio Surpresa", options: ["Cumprido", "Tentado", "Não feito"], width: "half" },
        { id: "chegada", type: "select", label: "Chegada", options: ["Parou na faixa", "Não chegou", "Encerrada pelo capitão"], width: "half" },
      ],
    },
    {
      id: "falhas",
      title: "Falhas",
      hint: "Uma linha por falha. Elas podem ir direto para o Relatório de Evolução.",
      fields: [
        {
          id: "ocorrencias",
          type: "table",
          label: "Falhas",
          blankRows: 5,
          initialRows: 2,
          addLabel: "Adicionar falha",
          columns: [
            { id: "onde", label: "Onde", weight: 1.1 },
            { id: "que", label: "O que aconteceu", weight: 1.9, multiline: true },
            { id: "causa", label: "Causa", weight: 1.7, multiline: true },
            { id: "correcao", label: "Correção", weight: 1.7, multiline: true },
            { id: "resolvida", label: "Resolvida", type: "check", weight: 0.8 },
          ],
        },
      ],
    },
    {
      id: "proxima",
      title: "Próxima rodada",
      fields: [{ id: "proxima", type: "textarea", label: "O que mudar antes de rodar de novo", rows: 3, blankLines: 3 }],
    },
  ],
};

export const diarioDoPrograma: DocTemplate = {
  id: "obr-diario-do-programa",
  title: "Diário do programa",
  description: "O código de hoje, as tarefas que rodam juntas, os testes feitos e o que mudar.",
  icon: "notebook",
  category: "engenharia",
  modalities: ["obr"],
  track: "resgate",
  sources: ["sim"],
  keywords: ["programa", "código", "blocos", "c++", "tarefas", "threads", "simulador", "teste", "versão", "diário", "resgate"],
  signatures: [],
  sections: [
    {
      id: "programa",
      title: "Programa",
      fields: [
        { id: "versao", type: "text", label: "Versão", placeholder: "Ex.: v3, curva mais lenta", width: "third" },
        { id: "robo", type: "text", label: "Robô", width: "third" },
        { id: "escrito", type: "select", label: "Escrito em", options: ["Blocos", "C++", "Outra linguagem"], width: "third" },
        { id: "objetivo", type: "textarea", label: "O que este programa precisa fazer", rows: 2, blankLines: 2 },
        {
          id: "tarefas",
          type: "table",
          label: "Tarefas que rodam ao mesmo tempo",
          optional: true,
          blankRows: 4,
          initialRows: 2,
          addLabel: "Adicionar tarefa",
          columns: [
            { id: "nome", label: "Tarefa", weight: 1.2 },
            { id: "como", label: "O que ela faz", weight: 2.4, multiline: true },
            { id: "motores", label: "Manda nos motores", type: "check", weight: 0.9 },
          ],
        },
        { id: "codigo", type: "textarea", code: true, label: "Código", rows: 14, blankLines: 16 },
      ],
    },
    {
      id: "testes",
      title: "Testes",
      hint: "Rodadas do Simulador chegam prontas. Acrescente as da pista de verdade.",
      fields: [
        {
          id: "testes",
          type: "table",
          label: "Rodadas",
          blankRows: 8,
          initialRows: 3,
          addLabel: "Adicionar rodada",
          columns: [
            { id: "quando", label: "Quando", weight: 1 },
            { id: "pista", label: "Pista", weight: 1.7 },
            { id: "pontos", label: "Pontos", type: "number", weight: 0.8 },
            { id: "falhas", label: "Falhas", type: "number", weight: 0.8 },
            { id: "tempo", label: "Tempo", weight: 0.8 },
            { id: "obs", label: "O que aconteceu", weight: 2, multiline: true },
          ],
        },
        { id: "mapa", type: "images", label: "Pista", optional: true, max: 2 },
      ],
    },
    {
      id: "proximo",
      title: "Próxima versão",
      fields: [
        { id: "aprendemos", type: "textarea", label: "O que aprendemos", rows: 3, blankLines: 3 },
        { id: "proxima", type: "textarea", label: "O que mudar", rows: 3, blankLines: 3 },
      ],
    },
  ],
};

export const rascunhoDeRecurso: DocTemplate = {
  id: "obr-rascunho-de-recurso",
  title: "Rascunho de recurso",
  description: "Organize os fatos em poucos minutos, antes de passar para o formulário da organização.",
  icon: "scale",
  category: "competicao",
  modalities: ["obr"],
  track: "resgate",
  requirement: {
    summary: "Até 1 hora depois do fato",
    detail: "Esta folha não vale como recurso. Ele só é aceito no formulário da organização, em até 1 hora, e só sobre a própria equipe (p. 80).",
  },
  keywords: ["recurso", "protesto", "árbitro", "reclamação", "arbitragem", "formulário"],
  signatures: ["Capitão(ã)"],
  sections: [
    {
      id: "fato",
      title: "O fato",
      fields: [
        { id: "arena", type: "text", label: "Arena", width: "third" },
        { id: "rodada", type: "text", label: "Rodada", width: "third" },
        { id: "arbitro", type: "text", label: "Árbitro", width: "third" },
        { id: "hora", type: "text", label: "Hora do fato", width: "half" },
        { id: "limite", type: "text", label: "Entregar até", width: "half" },
        { id: "aconteceu", type: "textarea", label: "O que aconteceu, em ordem", rows: 4, blankLines: 6 },
      ],
    },
    {
      id: "regra",
      title: "A regra",
      fields: [
        { id: "regra", type: "textarea", label: "O que o manual diz", rows: 2, blankLines: 3 },
        { id: "pagina", type: "text", label: "Página do manual", width: "half" },
        { id: "decisao", type: "text", label: "Decisão que recebemos", width: "half" },
      ],
    },
    {
      id: "pedido",
      title: "O pedido",
      fields: [
        { id: "pedido", type: "textarea", label: "O que pedimos", rows: 2, blankLines: 3 },
        { id: "provas", type: "textarea", label: "Provas e quem viu", rows: 2, blankLines: 3 },
        { id: "foto", type: "images", label: "Fotos", optional: true, max: 2 },
      ],
    },
  ],
};

/* --------------------------------------------------------------- Artística */

export const roteiroDePalco: DocTemplate = {
  id: "obr-roteiro-de-palco",
  title: "Roteiro de palco",
  description: "Cena por cena: o que robôs e pessoas fazem, som, luz e o plano para um reinício.",
  icon: "clapper",
  category: "competicao",
  modalities: ["obr"],
  track: "artistica",
  keywords: ["roteiro", "palco", "cena", "apresentação", "artística", "música", "ensaio", "montagem"],
  signatures: [],
  sections: [
    {
      id: "apresentacao",
      title: "Apresentação",
      fields: [
        { id: "nome", type: "text", label: "Nome da apresentação", width: "half" },
        { id: "duracao", type: "text", label: "Duração", placeholder: "3:20", help: "De 1:30 a 5:00, contando os reinícios.", width: "half" },
        { id: "historia", type: "textarea", label: "A história em poucas linhas", rows: 3, blankLines: 4 },
      ],
    },
    {
      id: "cenas",
      title: "Cenas",
      fields: [
        {
          id: "cenas",
          type: "table",
          label: "Cenas",
          blankRows: 8,
          initialRows: 4,
          addLabel: "Adicionar cena",
          columns: [
            { id: "inicio", label: "Começa em", weight: 0.8 },
            { id: "cena", label: "Cena", weight: 1.2 },
            { id: "robos", label: "Robôs", weight: 2, multiline: true },
            { id: "pessoas", label: "Pessoas", weight: 2, multiline: true },
            { id: "som", label: "Som e luz", weight: 1.4, multiline: true },
          ],
        },
        { id: "palco", type: "images", label: "Desenho do palco", optional: true, max: 2 },
      ],
    },
    {
      id: "montagem",
      title: "Montagem e reinício",
      hint: "São 7 minutos de palco, com montagem e desmontagem. Cada reinício ou intervenção tira 3 pontos.",
      fields: [
        {
          id: "montagem",
          type: "table",
          label: "Quem faz o quê na montagem",
          blankRows: 5,
          initialRows: 3,
          columns: [
            { id: "tarefa", label: "Tarefa", weight: 2.6 },
            { id: "quem", label: "Quem", weight: 1.2 },
            { id: "tempo", label: "Tempo", weight: 0.8 },
          ],
        },
        { id: "reinicio", type: "textarea", label: "Se um robô parar", rows: 2, blankLines: 3, help: "Quem decide reiniciar, de qual ponto e quem reposiciona." },
      ],
    },
    {
      id: "ensaios",
      title: "Ensaios",
      fields: [
        {
          id: "ensaios",
          type: "table",
          label: "Ensaios",
          blankRows: 5,
          initialRows: 2,
          addLabel: "Adicionar ensaio",
          columns: [
            { id: "data", label: "Data", type: "date", weight: 1.1 },
            { id: "tempo", label: "Tempo", weight: 0.7 },
            { id: "reinicios", label: "Reinícios", type: "number", weight: 0.7 },
            { id: "ajuste", label: "O que ajustar", weight: 3, multiline: true },
          ],
        },
      ],
    },
  ],
};

export const quatroRecursos: DocTemplate = {
  id: "obr-quatro-recursos",
  title: "Os quatro recursos",
  description: "O que cada recurso do robô faz em cena, como funciona e onde os juízes podem ver.",
  icon: "theater",
  category: "competicao",
  modalities: ["obr"],
  track: "artistica",
  keywords: ["recursos", "características", "entrevista", "artística", "locomoção", "interação", "manipulação", "reconhecimento", "juízes"],
  signatures: [],
  sections: [
    {
      id: "recursos",
      title: "Recursos",
      hint: "Escolha quatro entre locomoção, obstáculos, interação, manipulação, reconhecimento visual ou de áudio e localização. Conte a ação que dá para ver, não o nome do sensor.",
      fields: [
        {
          id: "recursos",
          type: "table",
          label: "Recursos",
          blankRows: 4,
          initialRows: 4,
          columns: [
            { id: "recurso", label: "Recurso", weight: 1.2 },
            { id: "acao", label: "O que o robô faz", weight: 2, multiline: true },
            { id: "como", label: "Como funciona", weight: 2.2, multiline: true },
            { id: "cena", label: "Em que cena", weight: 1 },
          ],
        },
      ],
    },
    {
      id: "integracao",
      title: "Juntos na apresentação",
      fields: [
        { id: "porque", type: "textarea", label: "Por que escolhemos estes quatro", rows: 3, blankLines: 3 },
        { id: "integracao", type: "textarea", label: "Como um recurso depende do outro", rows: 3, blankLines: 3 },
        { id: "fotos", type: "images", label: "Fotos dos recursos em ação", optional: true, max: 4, blankBoxes: 2 },
      ],
    },
    {
      id: "testes",
      title: "Testes",
      fields: [
        {
          id: "testes",
          type: "table",
          label: "Testes",
          blankRows: 4,
          initialRows: 2,
          columns: [
            { id: "recurso", label: "Recurso", weight: 1.2 },
            { id: "tentativas", label: "Tentativas", type: "number", weight: 0.8 },
            { id: "acertos", label: "Acertos", type: "number", weight: 0.8 },
            { id: "obs", label: "O que aprendemos", weight: 2.6, multiline: true },
          ],
        },
      ],
    },
  ],
};

/* ----------------------------------------------------------------- Teórica */

export const planoTeorica: DocTemplate = {
  id: "obr-plano-de-estudos",
  title: "Plano de estudos da Teórica",
  description: "Temas a reforçar, semana de estudo e resultados dos simulados.",
  icon: "graduation",
  category: "pesquisa",
  modalities: ["obr"],
  track: "teorica",
  sources: ["theory"],
  keywords: ["teórica", "prova", "estudo", "simulado", "nível", "plano", "matemática", "programação"],
  signatures: [],
  sections: [
    {
      id: "prova",
      title: "Prova",
      fields: [
        { id: "estudante", type: "text", label: "Estudante", width: "third" },
        { id: "nivel", type: "select", label: "Nível", options: ["Nível 0", "Nível 1", "Nível 2", "Nível 3", "Nível 4", "Nível 5"], width: "third" },
        { id: "data", type: "date", label: "Data da prova", width: "third" },
        { id: "meta", type: "text", label: "Meta", placeholder: "Ex.: passar para a segunda fase" },
      ],
    },
    {
      id: "temas",
      title: "Temas",
      fields: [
        {
          id: "temas",
          type: "table",
          label: "Temas",
          presetRows: [{ tema: "Robótica" }, { tema: "Programação" }, { tema: "Matemática" }, { tema: "Ciências" }, { tema: "Linguagens" }],
          columns: [
            { id: "tema", label: "Tema", weight: 1 },
            { id: "como", label: "Como estou", weight: 1.2 },
            { id: "revisar", label: "O que revisar", weight: 2.6, multiline: true },
            { id: "feito", label: "Feito", type: "check", weight: 0.6 },
          ],
        },
      ],
    },
    {
      id: "semana",
      title: "Semana",
      fields: [
        {
          id: "semana",
          type: "table",
          label: "Semana",
          presetRows: ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].map((dia) => ({ dia })),
          columns: [
            { id: "dia", label: "Dia", weight: 0.9 },
            { id: "horario", label: "Horário", weight: 0.9 },
            { id: "estudo", label: "O que estudar", weight: 3 },
            { id: "feito", label: "Feito", type: "check", weight: 0.6 },
          ],
        },
      ],
    },
    {
      id: "resultados",
      title: "Provas e simulados",
      fields: [
        {
          id: "resultados",
          type: "table",
          label: "Provas e simulados",
          blankRows: 6,
          initialRows: 2,
          addLabel: "Adicionar resultado",
          columns: [
            { id: "data", label: "Data", type: "date", weight: 1 },
            { id: "prova", label: "Prova ou simulado", weight: 2 },
            { id: "acertos", label: "Acertos", type: "number", weight: 0.7 },
            { id: "total", label: "Questões", type: "number", weight: 0.7 },
            { id: "rever", label: "O que rever", weight: 2, multiline: true },
          ],
        },
      ],
    },
  ],
};

/** Ordem da biblioteca da OBR. */
export const OBR_GROUPS: { id: string; track: NonNullable<DocTemplate["track"]>; title: string; note: string; templates: DocTemplate[] }[] = [
  { id: "entrega", track: "resgate", title: "Resgate: o que a Nacional pede", note: "Relatório e pôster somam 20% da nota final.", templates: [relatorioDeEvolucao, conteudoDoPoster, preparoParaEntrevista] },
  { id: "evento", track: "resgate", title: "Resgate: treino e dia da prova", note: "Folhas curtas para a bancada, a arena e a mesa do árbitro.", templates: [registroDeRodada, diarioDoPrograma, fichaTecnicaDoRobo, calibracao, cartaoDoCapitao, rascunhoDeRecurso] },
  { id: "artistica", track: "artistica", title: "Artística", note: "Para ensaiar e chegar pronto à entrevista.", templates: [roteiroDePalco, quatroRecursos] },
  { id: "teorica", track: "teorica", title: "Teórica", note: "Para organizar o estudo até a prova.", templates: [planoTeorica] },
];

export const OBR_TEMPLATES: DocTemplate[] = OBR_GROUPS.flatMap((g) => g.templates);
