/**
 * Faz Parte — conteúdo editorial, em dados puros.
 *
 * Separado em blocos com propósito próprio:
 * - institucional (`EET_*`, `ABOUT_*`);
 * - temas emocionais (`EMOTION_THEMES`), cada um com página de leitura;
 * - temas dos relatos (`STORY_THEMES`), usados para organizar as histórias da comunidade;
 * - Pausa para sentir (`REFLECTION_PROMPTS`, `FEELING_WORDS`);
 * - Além do troféu (`BEYOND_TROPHY`) e Continue a conversa (`CONVERSATIONS`).
 *
 * Tom: humano sem ser sentimental, direto, sem frase motivacional genérica.
 * Emoção difícil não é problema a eliminar; perseverar não é ignorar limite.
 */

export const EET_BASE = "/faz-parte";

export const eetHref = {
  home: EET_BASE,
  emotions: `${EET_BASE}/emocoes`,
  emotion: (slug: string) => `${EET_BASE}/emocoes/${slug}`,
  stories: `${EET_BASE}/relatos`,
  storiesByTheme: (theme: string) => `${EET_BASE}/relatos?tema=${theme}`,
  story: (slug: string) => `${EET_BASE}/relatos/${slug}`,
  submit: `${EET_BASE}/relatos/enviar`,
  edit: (id: string) => `${EET_BASE}/relatos/enviar?id=${id}`,
  myStories: `${EET_BASE}/relatos/meus`,
  pause: `${EET_BASE}/pausa`,
  beyond: `${EET_BASE}/alem-do-trofeu`,
  conversations: `${EET_BASE}/conversa`,
  conversation: (slug: string) => `${EET_BASE}/conversa/${slug}`,
  about: `${EET_BASE}/sobre`,
  guardian: (token: string) => `${EET_BASE}/autorizar/${token}`,
  moderation: "/dashboard/moderacao",
  moderationStory: (id: string) => `/dashboard/moderacao/${id}`,
} as const;

export const EET_NAV = [
  { href: eetHref.home, label: "Início" },
  { href: eetHref.emotions, label: "Emoções" },
  { href: eetHref.stories, label: "Relatos" },
  { href: eetHref.pause, label: "Pausa para sentir" },
  { href: eetHref.beyond, label: "Além do troféu" },
  { href: eetHref.conversations, label: "Frases" },
  { href: eetHref.about, label: "Sobre" },
] as const;

/* ------------------------------------------------------------ Institucional */

/** Nome da iniciativa (o ponto faz parte da marca, como em "Every Stage Matters."). */
export const EET_NAME = "Faz Parte";
export const EET_TAGLINE = "Sentir também faz parte da jornada.";

export const EET_HERO = {
  subtitle: "Por trás de cada robô, existe alguém que sente, aprende, erra, recomeça e continua.",
  intro:
    "Competir é sentir. É lidar com expectativas, enfrentar frustrações, celebrar pequenas conquistas e descobrir que nem sempre o resultado consegue representar tudo aquilo que vivemos.",
};

/** A mensagem central, em três frases que aparecem uma a uma. */
export const EET_CENTRAL_MESSAGE = [
  "Você não precisa vencer todas as partidas para reconhecer o quanto cresceu.",
  "Não precisa corresponder a todas as expectativas para ter orgulho da sua jornada.",
  "E não precisa deixar de sentir para continuar.",
] as const;

export const EET_FINAL_MESSAGE = [
  "Existe algo que não aparece nas pontuações, nos troféus ou nas classificações. Está nas pessoas que encontramos, nos erros que enfrentamos, nas histórias que construímos e na maneira como mudamos ao longo do caminho.",
  "Talvez não saibamos explicar exatamente por que continuamos. Mas continuamos porque existe algo nessa jornada que nos transforma.",
  "E isso também merece ser contado.",
] as const;

export const EET_SIGNATURE = "Porque a jornada também acontece dentro de nós.";

export const STORIES_INTRO =
  "Nem todas as histórias aparecem nos resultados. Algumas estão nos bastidores, nas dificuldades que enfrentamos, nas pessoas que encontramos e em tudo aquilo que aprendemos sem perceber.";

export const SUBMIT_INTRO = {
  title: "Sua história também importa.",
  text: "Talvez aquilo que você viveu possa ajudar alguém que está passando pela mesma situação. Compartilhe sua experiência. Não precisa ser uma história de vitória, nem precisa ter um final perfeito. Ela só precisa ser sua.",
};

export const BEYOND_QUOTE = "Os resultados contam parte da nossa história. Mas não contam tudo.";

/** Every Stage Matters × Faz Parte: mesma família, propósitos distintos. */
export const EET_FAMILY = [
  {
    name: "Every Stage Matters",
    translation: "Cada etapa importa.",
    text: "A metodologia: como uma equipe descobre, planeja, constrói, testa e compartilha ao longo da temporada.",
    href: "/every-stage-matters",
  },
  {
    name: "Faz Parte",
    translation: "Cada emoção faz parte.",
    text: "As pessoas: o que cada uma sente enquanto atravessa essas etapas, e como a equipe cuida disso junto.",
    href: EET_BASE,
  },
] as const;

/** Onde procurar ajuda quando não é só um dia difícil. Mostrado na Pausa e no Sobre. */
export const SUPPORT_NOTE = {
  title: "Quando pesa mais do que um dia difícil",
  text: "Este espaço é para refletir, não substitui acompanhamento profissional. Se a tristeza, a ansiedade ou o cansaço estão durando semanas, atrapalhando o sono, a escola ou o trabalho, converse com um adulto de confiança, com sua família ou com um profissional de saúde.",
  contacts: [
    { label: "CVV · apoio emocional, 24 horas", value: "188", href: "tel:188" },
    { label: "Conversa pelo site do CVV", value: "cvv.org.br", href: "https://cvv.org.br" },
    { label: "Emergência (SAMU)", value: "192", href: "tel:192" },
  ],
};

/* --------------------------------------------------------- Temas emocionais */

export type EmotionTone = "primary" | "secondary" | "accent" | "info" | "success" | "warning";

/** Forma geométrica que representa o tema nas ilustrações (`ThemeGlyph`). */
export type EmotionShape = "pressure" | "fracture" | "compare" | "weave" | "orbit" | "spiral";

export type EmotionTheme = {
  slug: string;
  number: string;
  title: string;
  /** Uma linha, para o card. */
  summary: string;
  /** Os pontos que o tema abrange. */
  points: readonly string[];
  tone: EmotionTone;
  shape: EmotionShape;
  /** Abertura da página de leitura. */
  lead: string;
  sections: readonly { heading: string; paragraphs: readonly string[] }[];
  /** Frase destacada no meio da leitura. */
  highlight: string;
  questions: readonly string[];
  /** Como puxar o assunto com a equipe. */
  teamTips: readonly { title: string; text: string }[];
  /** Temas de relatos que conversam com este. */
  storyThemes: readonly StoryThemeKey[];
};

export const EMOTION_THEMES: readonly EmotionTheme[] = [
  {
    slug: "pressao",
    number: "01",
    title: "A pressão de competir",
    summary: "O peso das expectativas, as suas e as dos outros, antes mesmo da partida começar.",
    points: [
      "Expectativas pessoais e externas.",
      "Medo de decepcionar.",
      "Ansiedade antes das partidas.",
      "Responsabilidade de representar uma equipe.",
    ],
    tone: "primary",
    shape: "pressure",
    lead:
      "A mão que treme antes de posicionar o robô não é sinal de que você não está pronto. Muitas vezes é o contrário: é o corpo avisando que aquilo importa.",
    sections: [
      {
        heading: "De onde vem o peso",
        paragraphs: [
          "Parte da pressão vem de fora: a família que veio assistir, a escola que patrocinou a viagem, a equipe do ano passado que chegou à final. Parte vem de dentro: a meta que você mesmo colocou, a comparação com o que imaginou que seria.",
          "As duas se misturam rápido. Em pouco tempo fica difícil saber se você está com medo de errar a missão ou com medo do que vão pensar se você errar.",
        ],
      },
      {
        heading: "O que a ansiedade faz, e o que ela não diz",
        paragraphs: [
          "Coração acelerado, estômago apertado, vontade de revisar o código pela décima vez. Isso é ansiedade, e ela é comum em quem compete, em qualquer nível.",
          "Ela costuma prever o pior com muita convicção. Mas sentir que vai dar errado não é informação sobre o que vai acontecer. É informação sobre o quanto você se importa.",
        ],
      },
      {
        heading: "Representar uma equipe",
        paragraphs: [
          "Quem opera o robô, apresenta o projeto ou responde aos juízes carrega a sensação de que tudo depende daquele momento. Não depende. O que chega à mesa é o resultado de meses de trabalho de várias pessoas.",
          "Dividir esse peso em voz alta ajuda: dizer \"estou nervoso\" para a equipe costuma diminuir a pressão, não aumentar.",
        ],
      },
    ],
    highlight: "Sentir pressão não significa que você não deveria estar ali. Significa que aquilo é importante para você.",
    questions: [
      "Quais expectativas você está carregando nesta competição? Quais delas são suas e quais vieram de outras pessoas?",
      "O que você imagina que vai acontecer se as coisas não saírem como planejado?",
      "Em que momento a pressão fica mais forte: antes, durante ou depois das partidas?",
      "O que costuma te ajudar a voltar para o presente quando a ansiedade cresce?",
    ],
    teamTips: [
      {
        title: "Abra espaço antes da partida",
        text: "Uma rodada curta antes de ir para a mesa: cada pessoa diz em uma palavra como está chegando. Sem comentários, só escutar.",
      },
      {
        title: "Separe meta de expectativa",
        text: "Combinem o que está sob controle da equipe (executar a rotina, revisar a checklist) e o que não está (a pontuação das outras equipes).",
      },
      {
        title: "Tire o peso de uma pessoa só",
        text: "Quem está na mesa ou na apresentação não representa a equipe sozinho. Deixem isso dito, de preferência por quem mentora.",
      },
    ],
    storyThemes: ["pressao-expectativas", "conquistas-superacao"],
  },
  {
    slug: "frustracao",
    number: "02",
    title: "A frustração do resultado",
    summary: "Quando o robô falha, a estratégia não funciona e o esforço não aparece na pontuação.",
    points: [
      "Quando o robô falha.",
      "Quando a estratégia não funciona.",
      "Quando o esforço não se transforma em resultado.",
      "A busca por culpados e a dificuldade de aceitar erros.",
    ],
    tone: "secondary",
    shape: "fracture",
    lead:
      "O robô que funcionou em todos os testes trava no round que importava. Não existe explicação que faça isso doer menos naquela hora, e não precisa existir.",
    sections: [
      {
        heading: "A distância entre esforço e resultado",
        paragraphs: [
          "Frustração é o que sentimos quando a realidade fica longe do que planejamos. Quanto mais você investiu, maior a distância parece.",
          "Isso não quer dizer que o investimento foi em vão. Quer dizer que o resultado mede uma parte pequena do que aconteceu: alguns minutos numa mesa, num dia específico, em condições que ninguém controla por completo.",
        ],
      },
      {
        heading: "Procurar culpados",
        paragraphs: [
          "Depois de um resultado ruim, é comum a equipe procurar um responsável: a pessoa que programou, a que montou o anexo, a que escolheu a estratégia. Às vezes a pessoa culpada é você mesmo.",
          "Entender o que deu errado é útil. Transformar isso em culpa não é. A pergunta \"o que aconteceu?\" ajuda a melhorar; a pergunta \"quem errou?\" costuma só machucar.",
        ],
      },
      {
        heading: "Dar tempo à frustração",
        paragraphs: [
          "Não é preciso tirar uma lição de tudo no mesmo dia. Às vezes a melhor coisa a fazer logo depois de um round ruim é beber água, sair um pouco do box e voltar quando der.",
          "A análise pode esperar algumas horas. Ela fica melhor quando ninguém está mais com raiva.",
        ],
      },
    ],
    highlight: "Uma falha não apaga todo o trabalho que levou você até ali.",
    questions: [
      "Você está frustrado com o resultado ou com a expectativa que criou?",
      "O que estava fora do controle da equipe nesta partida?",
      "Tem alguém que você culpou, em voz alta ou em pensamento? Como você se sente sobre isso agora?",
      "Se um amigo tivesse passado pelo mesmo, o que você diria a ele?",
    ],
    teamTips: [
      {
        title: "Esfriem antes de analisar",
        text: "Combinem um intervalo antes de discutir o que deu errado. Dez minutos já mudam o tom da conversa.",
      },
      {
        title: "Falem de fatos, não de pessoas",
        text: "\"O sensor leu a linha errado na curva 3\" em vez de \"você calibrou errado\". O problema fica na mesa, não em alguém.",
      },
      {
        title: "Registrem para a próxima",
        text: "Anotem o que aconteceu no Diário ou no LabTest. Ver a falha registrada como dado ajuda a separar o erro da pessoa.",
      },
    ],
    storyThemes: ["frustracao-recomeco", "aprendizados-para-vida"],
  },
  {
    slug: "nao-ser-suficiente",
    number: "03",
    title: "O medo de não ser suficiente",
    summary: "A comparação com outras equipes e a sensação de estar sempre atrasado.",
    points: [
      "Comparação com outras equipes.",
      "Insegurança sobre as próprias capacidades.",
      "Sensação de estar atrasado.",
      "Dificuldade de reconhecer o próprio progresso.",
    ],
    tone: "info",
    shape: "compare",
    lead:
      "Você passa pelo pit, vê o robô da equipe ao lado e, em dez segundos, todo o seu trabalho parece pequeno. Quase todo mundo já viveu esse momento.",
    sections: [
      {
        heading: "A comparação é injusta por natureza",
        paragraphs: [
          "Quando comparamos, colocamos os bastidores da nossa equipe ao lado da vitrine das outras. Vemos o robô pronto delas, não as madrugadas, as versões que não funcionaram ou as discussões que tiveram.",
          "Outras equipes têm outro tempo de existência, outros recursos e outras pessoas. Comparar pode inspirar. Mas, quando vira régua do seu valor, deixa de ajudar.",
        ],
      },
      {
        heading: "Estar atrasado em relação a quê?",
        paragraphs: [
          "A sensação de atraso costuma vir de um cronograma imaginário: onde você \"deveria\" estar nesta altura da temporada, da escola ou da vida.",
          "Vale perguntar de onde veio esse cronograma. Muitas vezes ele foi montado olhando para quem estava num ponto muito diferente do seu.",
        ],
      },
      {
        heading: "O progresso que não aparece",
        paragraphs: [
          "Quem está perto do próprio trabalho todos os dias raramente percebe o quanto evoluiu. O que você aprendeu vira óbvio para você, e por isso parece pouco.",
          "Olhar para trás ajuda: o primeiro código da temporada, a primeira apresentação, a primeira vez que você explicou algo para alguém da equipe.",
        ],
      },
    ],
    highlight: "Reconhecer o próprio progresso não é se acomodar. É ter um ponto de partida honesto para o próximo passo.",
    questions: [
      "Com quem você mais tem se comparado? O que essa comparação deixa de fora?",
      "O que você sabe fazer hoje que não sabia no começo da temporada?",
      "De onde vem a ideia de onde você \"deveria\" estar agora?",
      "Qual parte do seu trabalho você costuma diminuir quando alguém elogia?",
    ],
    teamTips: [
      {
        title: "Façam a linha do tempo da equipe",
        text: "Juntem fotos e registros do começo da temporada e coloquem ao lado do que existe hoje. A diferença costuma surpreender.",
      },
      {
        title: "Troquem o \"eles têm\" por \"o que aprendemos com eles\"",
        text: "Visitar o pit de outra equipe pode virar pesquisa em vez de comparação. Perguntem como chegaram àquela solução.",
      },
      {
        title: "Nomeiem o progresso de cada pessoa",
        text: "No fim de um encontro, cada um aponta algo que viu outra pessoa fazer melhor do que antes.",
      },
    ],
    storyThemes: ["pressao-expectativas", "aprendizados-para-vida"],
  },
  {
    slug: "convivencia",
    number: "04",
    title: "A convivência",
    summary: "Conflitos, diferenças de opinião e o trabalho de confiar em quem está do seu lado.",
    points: [
      "Conflitos dentro da equipe.",
      "Diferenças de opinião.",
      "Comunicação e confiança.",
      "Aprender a respeitar os limites dos outros.",
    ],
    tone: "warning",
    shape: "weave",
    lead:
      "Uma equipe é um grupo de pessoas cansadas, com prazos, opiniões fortes e pouco espaço no box. Conflito não é sinal de que algo está errado. É parte de trabalhar junto.",
    sections: [
      {
        heading: "Discordar faz parte",
        paragraphs: [
          "Duas pessoas que se importam com o robô vão discordar sobre ele. O que define a convivência não é a ausência de discussão, mas o que acontece com a relação depois dela.",
          "Discordar da ideia é diferente de atacar quem a teve. Quando essa linha é cruzada, vale parar e voltar um passo, mesmo no meio do prazo.",
        ],
      },
      {
        heading: "Confiança se constrói em coisas pequenas",
        paragraphs: [
          "Fazer o que combinou, avisar quando não vai conseguir, admitir que errou, dar crédito para quem fez. Nenhuma dessas coisas aparece na pontuação, e todas aparecem na equipe.",
          "Quando a confiança está baixa, até pedidos simples soam como crítica. Às vezes o problema não é a mensagem, é o que a relação acumulou até ali.",
        ],
      },
      {
        heading: "Os limites dos outros",
        paragraphs: [
          "Cada pessoa chega com uma quantidade diferente de tempo, energia e vida acontecendo fora da robótica. Quem fica até mais tarde não é necessariamente mais comprometido do que quem precisa ir embora.",
          "Respeitar limites também é proteger a equipe: ninguém trabalha bem esgotado por muito tempo.",
        ],
      },
    ],
    highlight: "Discordar da ideia não é desistir da pessoa.",
    questions: [
      "Tem alguma conversa que você está evitando ter com alguém da equipe?",
      "O que você gostaria que sua equipe entendesse sobre como você se sente?",
      "Em que situação você se sentiu ouvido de verdade? O que a outra pessoa fez?",
      "Que limite seu os outros não conhecem, e que limite dos outros você pode estar ignorando?",
    ],
    teamTips: [
      {
        title: "Combinem como discordar",
        text: "Antes do conflito aparecer, definam regras simples: uma pessoa fala por vez, críticas são sobre a ideia, e qualquer um pode pedir uma pausa.",
      },
      {
        title: "Façam uma retrospectiva curta",
        text: "Depois de cada encontro ou evento: o que funcionou entre nós, o que atrapalhou, o que vamos tentar diferente. Sem procurar culpados.",
      },
      {
        title: "Perguntem antes de cobrar",
        text: "\"Está tudo bem? Percebi que você não conseguiu terminar\" abre mais portas do que \"por que não fez?\".",
      },
    ],
    storyThemes: ["amizades-pertencimento", "aprendizados-para-vida"],
  },
  {
    slug: "pertencer",
    number: "05",
    title: "A alegria de pertencer",
    summary: "Amizades, momentos inesperados e o gosto por fazer parte de algo.",
    points: ["Amizades.", "Momentos inesperados.", "Pequenas conquistas.", "O amor pela robótica e pela comunidade."],
    tone: "accent",
    shape: "orbit",
    lead:
      "Muita gente entra na robótica pelo robô e fica pelas pessoas. A piada interna do box, a equipe adversária que emprestou uma peça, o abraço depois do último round.",
    sections: [
      {
        heading: "As alegrias também precisam de espaço",
        paragraphs: [
          "Falar de emoções na competição não é falar só do que dói. Alegria, orgulho e gratidão também passam rápido demais quando a gente só olha para a próxima partida.",
          "Parar para perceber o que foi bom não é perda de tempo. É o que dá sentido ao resto.",
        ],
      },
      {
        heading: "Pequenas conquistas",
        paragraphs: [
          "O anexo que finalmente encaixou. A apresentação em que você não travou. A primeira vez que alguém da equipe pediu a sua opinião. Nada disso aparece no ranking, e tudo isso conta.",
        ],
      },
      {
        heading: "Uma comunidade, não só uma disputa",
        paragraphs: [
          "Em torneios de robótica, as equipes competem e se ajudam ao mesmo tempo. Essa mistura é rara e é uma das coisas mais bonitas dessa comunidade.",
          "Pertencer também é uma responsabilidade: o jeito como você trata quem acabou de chegar é parte do que faz alguém querer ficar.",
        ],
      },
    ],
    highlight: "Algumas das melhores coisas da temporada não estavam no planejamento.",
    questions: [
      "Qual pequena conquista você quase deixou passar?",
      "Quem fez você se sentir parte da equipe? Essa pessoa sabe disso?",
      "Qual momento inesperado desta temporada você quer lembrar daqui a alguns anos?",
      "O que te faz gostar de robótica, além de competir?",
    ],
    teamTips: [
      {
        title: "Celebrem o que não pontua",
        text: "Reservem um momento no fim do evento para cada pessoa contar algo bom que viveu, por menor que seja.",
      },
      {
        title: "Agradeçam pelo nome",
        text: "\"Obrigado, Ana, por ter refeito a apresentação comigo\" vale mais do que um agradecimento geral para todo mundo.",
      },
      {
        title: "Recebam bem quem chega",
        text: "Deem a quem é novo uma tarefa real e alguém de referência. Pertencer começa por ser incluído no trabalho.",
      },
    ],
    storyThemes: ["amizades-pertencimento", "conquistas-superacao"],
  },
  {
    slug: "continuar",
    number: "06",
    title: "A vontade de continuar",
    summary: "Recomeçar depois de um erro e entender que o resultado não define toda a jornada.",
    points: [
      "Recomeçar depois de um erro.",
      "Reconhecer a própria evolução.",
      "Aprender com cada temporada.",
      "Entender que o resultado não define toda a jornada.",
    ],
    tone: "success",
    shape: "spiral",
    lead:
      "Continuar não é fingir que não doeu. É voltar à mesa com o que aconteceu, e não apesar do que aconteceu.",
    sections: [
      {
        heading: "Continuar não é aguentar tudo",
        paragraphs: [
          "Perseverança às vezes é vendida como ignorar o cansaço e seguir em frente a qualquer custo. Esse não é o caminho que este espaço defende.",
          "Continuar de forma saudável inclui descansar, pedir ajuda, mudar de função na equipe ou até fazer uma pausa. Parar um pouco também pode ser parte de seguir.",
        ],
      },
      {
        heading: "Cada temporada deixa alguma coisa",
        paragraphs: [
          "O desafio muda todo ano, e o que você aprende fica: um jeito de resolver problemas, uma forma de trabalhar em grupo, a confiança de já ter passado por algo difícil.",
          "Quando a temporada acaba, nem sempre é fácil perceber isso. Às vezes só fica claro meses depois, numa situação que não tem nada a ver com robôs.",
        ],
      },
      {
        heading: "O resultado é um capítulo",
        paragraphs: [
          "Uma classificação ruim pode ser o fim de um torneio. Não é o fim da sua história com a robótica, nem uma definição sobre quem você é.",
          "E, para quem está se despedindo, o fim de uma temporada também não apaga o que foi vivido nela.",
        ],
      },
    ],
    highlight: "Perseverar não significa ignorar o que você sente. Significa levar isso com você enquanto decide o próximo passo.",
    questions: [
      "O que você aprendeu sobre si mesmo nesta temporada?",
      "O que você faria diferente, e o que faria exatamente igual?",
      "Você está precisando continuar ou precisando descansar? O que te diz isso?",
      "O que você quer levar desta temporada para a próxima, ou para fora da robótica?",
    ],
    teamTips: [
      {
        title: "Fechem a temporada com cuidado",
        text: "Antes de planejar a próxima, façam um encontro só para olhar a que passou: o que deu certo, o que doeu, o que fica.",
      },
      {
        title: "Despeçam-se de quem sai",
        text: "Integrantes que estão saindo levam histórias que a equipe precisa ouvir. Peçam que deixem um registro para quem chega.",
      },
      {
        title: "Respeitem pausas",
        text: "Quem precisa diminuir o ritmo não está abandonando a equipe. Combinem formas de participar que caibam na vida de cada um.",
      },
    ],
    storyThemes: ["frustracao-recomeco", "despedidas-encerramentos"],
  },
];

export function findEmotionTheme(slug: string): EmotionTheme | undefined {
  return EMOTION_THEMES.find((t) => t.slug === slug);
}

/* ----------------------------------------------------------- Temas dos relatos */

export const STORY_THEMES = [
  { key: "pressao-expectativas", label: "Pressão e expectativas", tone: "primary" },
  { key: "frustracao-recomeco", label: "Frustração e recomeço", tone: "secondary" },
  { key: "amizades-pertencimento", label: "Amizades e pertencimento", tone: "accent" },
  { key: "conquistas-superacao", label: "Conquistas e superação", tone: "success" },
  { key: "despedidas-encerramentos", label: "Despedidas e encerramentos", tone: "warning" },
  { key: "aprendizados-para-vida", label: "Aprendizados que levamos para a vida", tone: "info" },
] as const satisfies readonly { key: string; label: string; tone: EmotionTone }[];

export type StoryThemeKey = (typeof STORY_THEMES)[number]["key"];

export const STORY_THEME_KEYS = STORY_THEMES.map((t) => t.key) as readonly StoryThemeKey[];

export function storyTheme(key: string) {
  return STORY_THEMES.find((t) => t.key === key) ?? STORY_THEMES[STORY_THEMES.length - 1];
}

export function isStoryTheme(value: unknown): value is StoryThemeKey {
  return typeof value === "string" && (STORY_THEME_KEYS as readonly string[]).includes(value);
}

/* ------------------------------------------------------------ Pausa para sentir */

export const REFLECTION_PROMPTS = [
  { key: "depois-da-partida", text: "Como você está se sentindo depois da última partida?", moment: "Agora" },
  { key: "o-que-pesou", text: "O que mais pesou durante essa competição?", moment: "Agora" },
  { key: "resultado-ou-expectativa", text: "Você está frustrado com o resultado ou com a expectativa que criou?", moment: "Agora" },
  { key: "equipe-entender", text: "O que gostaria que sua equipe entendesse sobre como você se sente?", moment: "Equipe" },
  { key: "pequena-conquista", text: "Qual pequena conquista você quase deixou passar?", moment: "Olhar de novo" },
  { key: "sobre-si", text: "O que você aprendeu sobre si mesmo nesta temporada?", moment: "Temporada" },
  { key: "antes-de-competir", text: "O que está passando pela sua cabeça antes de competir?", moment: "Antes" },
  { key: "precisa-agora", text: "Do que você está precisando agora: descanso, conversa, silêncio ou outra coisa?", moment: "Agora" },
] as const;

export type ReflectionPromptKey = (typeof REFLECTION_PROMPTS)[number]["key"];

/** Chave de uma pergunta de tema: `tema:<slug>:<índice>`. */
export const themeQuestionKey = (slug: string, index: number) => `tema:${slug}:${index}`;

/**
 * Pergunta pela chave: uma das gerais da Pausa ou uma das perguntas de um
 * tema emocional (quando a pessoa chega pela página do tema).
 */
export function findPrompt(key: string | null | undefined): { key: string; text: string; moment: string } | undefined {
  if (!key) return undefined;
  const general = REFLECTION_PROMPTS.find((p) => p.key === key);
  if (general) return general;
  const m = /^tema:([a-z-]+):(\d)$/.exec(key);
  if (!m) return undefined;
  const theme = EMOTION_THEMES.find((t) => t.slug === m[1]);
  const text = theme?.questions[Number(m[2])];
  return theme && text ? { key, text, moment: theme.title } : undefined;
}

/** Palavras para nomear o que sente. Substantivos, para não marcar gênero. */
export const FEELING_WORDS = [
  "ansiedade",
  "frustração",
  "cansaço",
  "alívio",
  "orgulho",
  "tristeza",
  "raiva",
  "insegurança",
  "medo",
  "alegria",
  "gratidão",
  "calma",
  "confusão",
  "esperança",
  "solidão",
  "pertencimento",
] as const;

/** A leitura que conversa com cada palavra ("Como você está chegando hoje?"). */
export const FEELING_THEME: Record<(typeof FEELING_WORDS)[number], string> = {
  ansiedade: "pressao",
  frustração: "frustracao",
  cansaço: "continuar",
  alívio: "continuar",
  orgulho: "pertencer",
  tristeza: "frustracao",
  raiva: "frustracao",
  insegurança: "nao-ser-suficiente",
  medo: "pressao",
  alegria: "pertencer",
  gratidão: "pertencer",
  calma: "pertencer",
  confusão: "nao-ser-suficiente",
  esperança: "continuar",
  solidão: "convivencia",
  pertencimento: "pertencer",
};

/* ------------------------------------------------------------- Além do troféu */

export const BEYOND_TROPHY = [
  {
    number: "01",
    title: "O que aprendemos com os erros",
    text: "O round que deu errado costuma ensinar mais do que o que deu certo. Não porque errar seja bom, mas porque obriga a olhar de perto.",
    prompt: "Qual erro desta temporada mudou o jeito como você trabalha?",
  },
  {
    number: "02",
    title: "Como mudamos ao longo das temporadas",
    text: "A pessoa que entrou na equipe e a que está nela hoje não são a mesma. Essa diferença raramente aparece num placar.",
    prompt: "O que era difícil para você há um ano e hoje é natural?",
  },
  {
    number: "03",
    title: "As pessoas que conhecemos",
    text: "Colegas de equipe, mentores, voluntários, gente de outras cidades. Algumas ficam só aquele fim de semana, outras ficam para a vida.",
    prompt: "Quem você conheceu por causa da robótica e não conheceria de outro jeito?",
  },
  {
    number: "04",
    title: "As habilidades que desenvolvemos",
    text: "Programar e montar, sim. Mas também explicar uma ideia para um juiz, negociar uma estratégia, organizar um cronograma, lidar com o nervosismo.",
    prompt: "Que habilidade você desenvolveu sem perceber que estava aprendendo?",
  },
  {
    number: "05",
    title: "Os momentos que não estavam no planejamento",
    text: "A peça emprestada por uma equipe rival. A viagem de ônibus. A solução que apareceu às onze da noite, quando todo mundo já ia desistir.",
    prompt: "Qual momento inesperado você ainda conta para as pessoas?",
  },
  {
    number: "06",
    title: "O que levamos para a vida depois da competição",
    text: "A temporada acaba, a equipe muda, o robô é desmontado. O que fica vai com você para a escola, para o trabalho, para outras equipes.",
    prompt: "O que da robótica você já usou fora dela?",
  },
] as const;

/* ---------------------------------------------------------- Continue a conversa */

export type Conversation = {
  slug: string;
  title: string;
  /** Frase curta usada no compartilhamento. */
  share: string;
  paragraphs: readonly string[];
  tone: EmotionTone;
  /** Tema emocional relacionado, para continuar lendo. */
  emotion: string;
};

export const CONVERSATIONS: readonly Conversation[] = [
  {
    slug: "medo-antes-de-competir",
    title: "Está tudo bem sentir medo antes de competir.",
    share: "Sentir medo antes de competir não quer dizer que você não está pronto.",
    paragraphs: [
      "Medo antes de uma partida não é sinal de que você não está pronto. É o corpo reagindo a algo que importa para você.",
      "Você não precisa esperar o medo ir embora para entrar na arena. Pode ir com ele, respirar, olhar para a sua equipe e fazer o que treinou.",
    ],
    tone: "primary",
    emotion: "pressao",
  },
  {
    slug: "expectativas",
    title: "Você não precisa carregar todas as expectativas.",
    share: "Nem toda expectativa que você carrega é sua.",
    paragraphs: [
      "Algumas expectativas são suas. Outras chegaram de fora: da família, da escola, da temporada passada, de uma comparação.",
      "Vale separar umas das outras. Você pode escolher quais quer levar, e devolver com cuidado as que nunca foram suas.",
    ],
    tone: "warning",
    emotion: "pressao",
  },
  {
    slug: "uma-falha",
    title: "Uma falha não apaga todo o seu trabalho.",
    share: "Uma falha mostra um momento, não toda a temporada.",
    paragraphs: [
      "Uma falha mostra o que aconteceu em alguns minutos, numa mesa, num dia. Não mostra os meses de testes, as versões refeitas e o que você aprendeu para chegar ali.",
      "Olhe para o erro com atenção. Só não deixe que ele conte a história inteira.",
    ],
    tone: "secondary",
    emotion: "frustracao",
  },
  {
    slug: "derrota-nao-define",
    title: "Não transforme uma derrota em uma definição sobre quem você é.",
    share: "Perder uma partida diz algo sobre uma partida. Não sobre quem você é.",
    paragraphs: [
      "\"Perdemos\" é diferente de \"somos ruins\". \"Errei\" é diferente de \"sou um erro\".",
      "Uma derrota diz algo sobre uma partida. Quem você é aparece no que você faz com ela: o que aprende, como trata quem estava com você, se decide continuar.",
    ],
    tone: "info",
    emotion: "nao-ser-suficiente",
  },
  {
    slug: "equipe-que-cuida",
    title: "A equipe também precisa aprender a cuidar de quem faz parte dela.",
    share: "Uma equipe forte também é uma equipe que cuida das suas pessoas.",
    paragraphs: [
      "Equipes treinam estratégia, programação e apresentação. Cuidar das pessoas também se aprende, e também precisa de prática.",
      "Perguntar como alguém está, perceber quem ficou quieto demais, dividir o peso de quem está sobrecarregado. Isso também é trabalho de equipe.",
    ],
    tone: "accent",
    emotion: "convivencia",
  },
  {
    slug: "fim-de-temporada",
    title: "O fim de uma temporada não é o fim da sua história.",
    share: "Uma temporada termina. O que você viveu nela continua com você.",
    paragraphs: [
      "Quando a temporada acaba, é normal sentir um vazio, mesmo depois de um bom resultado. Era muito tempo, muita gente e muito sentido num lugar só.",
      "A próxima pode ser na mesma equipe, em outra, como mentor ou em algo que nem envolve robôs. O que você viveu continua com você.",
    ],
    tone: "success",
    emotion: "continuar",
  },
];

export function findConversation(slug: string) {
  return CONVERSATIONS.find((c) => c.slug === slug);
}

/* ------------------------------------------------------------------- Sobre */

export const ABOUT_SECTIONS = [
  {
    title: "O nome",
    paragraphs: [
      "Faz Parte. Sentir também faz parte da jornada. Pressão, frustração, medo, alegria e vontade de desistir não são desvios do caminho competitivo: acontecem dentro dele, com todo mundo que compete.",
      "O nome também fala de pertencer. Ninguém precisa esconder o que sente para fazer parte de uma equipe.",
    ],
  },
  {
    title: "Por que existe",
    paragraphs: [
      "Competir envolve muito mais do que construir, programar e apresentar um robô. Envolve expectativas, ansiedade, pressão, frustração, amizades, conquistas, medo de decepcionar e a vontade de continuar mesmo quando as coisas não saem como planejado.",
      "O Faz Parte abre espaço para essas experiências. A ideia é ajudar competidores, mentores e equipes a reconhecer o que sentem, entender suas reações e perceber que a evolução pessoal também faz parte da jornada competitiva.",
    ],
  },
  {
    title: "O que ele é, e o que não é",
    paragraphs: [
      "É um espaço educativo, reflexivo e comunitário: textos para ler, perguntas para pensar, histórias da comunidade e um lugar privado para escrever.",
      "Não é atendimento psicológico, diagnóstico nem tratamento. Ninguém da equipe RoboStage lê as suas reflexões, e os relatos publicados não são analisados como casos clínicos.",
    ],
  },
  {
    title: "Como os relatos funcionam",
    paragraphs: [
      "Qualquer pessoa com conta no RoboStage pode enviar um relato. Nada é publicado automaticamente: a equipe RoboStage lê cada história, confere as autorizações e pode sugerir ajustes para proteger quem escreveu e quem é citado.",
      "Os relatos não têm curtidas, rankings ou contadores. Não são publicações para engajamento, são histórias para ler com calma.",
    ],
  },
  {
    title: "Privacidade",
    paragraphs: [
      "E-mails e dados de contato nunca aparecem no site. Você escolhe o nome público, pode usar um pseudônimo ou publicar como anônimo.",
      "Menores de 18 anos só publicam com a autorização de um responsável, que recebe o relato por e-mail, lê e responde. Você pode pedir correção ou remoção do seu relato a qualquer momento em \"Meus relatos\"; ao pedir remoção, o relato sai do site na hora.",
      "As reflexões da Pausa para sentir ficam guardadas na sua conta, visíveis só para você. Elas não são publicadas, não vão para mentores nem para sua equipe, e você pode apagá-las quando quiser.",
    ],
  },
] as const;
