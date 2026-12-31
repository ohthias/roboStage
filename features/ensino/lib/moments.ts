/**
 * Montar aula: momentos prontos e aulas inteiras de robótica. Um momento diz o
 * que o professor faz, o que a turma faz e o que aparece na aula dos alunos.
 * Vira um plano e uma aula do Engrena (`build-lesson.ts`), que se editam como
 * qualquer página.
 */
import { SIMULATOR_CHALLENGES, type SimulatorChallenge } from "@/features/leagues/obr/simulador/lib/challenges";

export const MOMENT_KINDS = {
  abertura: "Abrir",
  explicacao: "Explicar",
  pratica: "Praticar",
  jogo: "Jogar",
  conversa: "Conversar",
  fechamento: "Fechar",
} as const;
export type MomentKind = keyof typeof MOMENT_KINDS;
export type Moment = {
  kind: MomentKind;
  title: string;
  minutes: number;
  teacher: string;
  students: string;
  /** O que a turma lê. Uma linha por parágrafo; "- " vira item para marcar. */
  sheet: string;
  materials: string[];
  challenge?: SimulatorChallenge["id"];
};
export type LessonDraft = { title: string; goal: string; className: string; subject: string; date: string; level: string; moments: (Moment & { id: string })[] };
export const MAX_MOMENTS = 12;

const m = (kind: MomentKind, title: string, minutes: number, teacher: string, students: string, sheet: string, materials: string[] = [], challenge?: Moment["challenge"]): Moment => ({ kind, title, minutes, teacher, students, sheet, materials, ...(challenge ? { challenge } : {}) });

/** Servem em qualquer tema: o professor completa com o assunto do dia. */
export const MOMENTS: readonly Moment[] = [
  m("abertura", "Pergunta na parede", 5, "Projeta uma pergunta e espera um minuto antes de ouvir respostas", "Pensam em silêncio, contam para a dupla e depois para a turma", "Leia a pergunta do telão e pense sozinho por um minuto.\nDepois conte para a sua dupla. Vocês concordam?", []),
  m("abertura", "Robô humano", 10, "Escolhe um aluno para ser o robô e obedece só ao que foi dito, ao pé da letra", "Dão comandos curtos para o robô atravessar a sala", "Um colega é o robô e só entende comandos exatos: “dê 2 passos”, “vire à direita”.\n- Levem o robô até a porta\n- Anotem o comando que deu errado\n- Escrevam de novo, sem deixar dúvida", ["Fita para marcar o caminho no chão"]),
  m("abertura", "O que deu errado?", 5, "Mostra um vídeo ou uma foto de um robô que falhou", "Levantam causas possíveis", "Veja o robô do telão. Ele não fez o que devia.\n- Escreva duas causas possíveis\n- Marque a que você testaria primeiro", ["Foto ou vídeo de uma falha"]),
  m("explicacao", "Mostrar funcionando", 10, "Faz ao vivo, erra de propósito uma vez e pede ajuda para corrigir", "Preveem o que vai acontecer antes de cada teste", "Antes de cada teste, escreva o que você acha que vai acontecer.\nDepois compare com o que aconteceu.", ["Robô montado ou simulador no telão"]),
  m("explicacao", "Explicação curta", 10, "Explica uma ideia só, com um exemplo", "Anotam com as próprias palavras", "Escreva aqui a ideia principal, com um exemplo.", []),
  m("pratica", "Desafio no simulador", 20, "Circula, pergunta “o que você mudou?” e não toca no teclado", "Testam, mudam uma coisa por vez e anotam", "Tudo roda no navegador, sem conta e sem robô.\n- Rode uma vez sem mudar nada\n- Mude uma coisa só e rode de novo\n- Anote o que cada mudança fez", ["Um computador por dupla, com internet"], "iniciante"),
  m("pratica", "Mão na massa", 25, "Define o critério de pronto e avisa quando faltar metade do tempo", "Constroem, testam e ajustam em grupo", "- Combinem quem constrói, quem testa e quem anota\n- Façam a primeira versão em 10 minutos, mesmo feia\n- Testem três vezes antes de mudar", ["Um kit por grupo", "Folha para anotar os testes"]),
  m("pratica", "Rodízio de estações", 30, "Monta três estações e marca a troca a cada 10 minutos", "Passam por todas, com uma tarefa em cada", "São três estações. Troquem quando o tempo do telão zerar.\n- Estação 1: montar\n- Estação 2: programar\n- Estação 3: testar e medir", ["Três mesas com a tarefa escrita"]),
  m("jogo", "Corrida de comandos", 10, "Fala um objetivo; o grupo que escrever o programa mais curto que funciona pontua", "Escrevem no papel e defendem a resposta", "O telão mostra um objetivo. Escrevam o programa com o menor número de comandos.\nSó vale se funcionar.", ["Papel e caneta por grupo"]),
  m("jogo", "Verdadeiro ou falso em pé", 5, "Lê afirmações; cada lado da sala é uma resposta", "Vão para o lado que escolhem e explicam por quê", "Ouça a frase e vá para um lado da sala: verdadeiro ou falso.\nEsteja pronto para explicar a sua escolha.", []),
  m("jogo", "Desafio surpresa", 10, "Muda uma regra no meio: menos tempo, uma peça a menos, outra pista", "Adaptam o que já fizeram", "A regra mudou! Leia no telão.\n- O que do seu robô continua servindo?\n- O que é preciso mudar primeiro?", []),
  m("conversa", "Volta pelas mesas", 10, "Organiza a visita entre grupos", "Metade explica, metade visita e deixa uma pergunta", "- Visite duas mesas\n- Deixe uma pergunta em cada uma\n- Volte e responda às que deixaram na sua", ["Papel adesivo"]),
  m("conversa", "Defender uma escolha", 10, "Pergunta “como vocês sabem?” até aparecer um teste", "Mostram o dado que sustentou a decisão", "Escolha uma decisão do seu grupo.\nQual teste mostrou que ela era boa?", []),
  m("fechamento", "Bilhete de saída", 5, "Recolhe os bilhetes e separa por dúvida para a próxima aula", "Escrevem uma coisa que aprenderam e uma dúvida", "Antes de sair, responda:\n- Uma coisa que eu sei fazer agora\n- Uma dúvida que ficou", ["Um papel por aluno"]),
  m("fechamento", "Registro do grupo", 10, "Confere se há foto, medida e motivo", "Registram o que mudou e por quê", "- Foto ou desenho da última versão\n- O que mudou desde o começo\n- O que vocês fariam com mais uma aula", ["Caderno do grupo"]),
];

export type ReadyLesson = { id: string; title: string; goal: string; subject: string; level: string; moments: Moment[] };
const outTicket = MOMENTS.find((x) => x.title === "Bilhete de saída")!;

export const READY_LESSONS: readonly ReadyLesson[] = [
  {
    id: "algoritmo",
    title: "Comandos sem deixar dúvida",
    goal: "Escrever uma sequência de comandos que outra pessoa execute sem perguntar nada.",
    subject: "Algoritmos",
    level: "6º ano em diante",
    moments: [
      m("abertura", "Robô humano", 10, "Escolhe um aluno para ser o robô e obedece ao pé da letra", "Dão comandos para o robô chegar à porta", "Um colega é o robô e só entende comandos exatos.\n- Levem o robô até a porta\n- Anotem o comando que deu errado", ["Fita para marcar o caminho"]),
      m("explicacao", "O que é um algoritmo", 10, "Junta os comandos que falharam e pergunta o que faltava", "Reescrevem os comandos confusos", "Algoritmo é uma sequência de passos em ordem, sem deixar dúvida.\n“Ande um pouco” não serve: quanto é um pouco? “Ande 3 passos” serve."),
      m("pratica", "Escrever, trocar, executar", 20, "Troca as folhas entre os grupos", "Escrevem um caminho e executam o do outro grupo", "- Escreva um caminho de pelo menos 6 comandos\n- Troque com outro grupo\n- Execute exatamente o que está escrito\n- Devolva com o ponto em que você travou", ["Folha quadriculada"]),
      m("conversa", "Onde travou", 5, "Coleciona no quadro os erros que se repetiram", "Contam o que mudariam", "Qual foi a dúvida mais comum? Reescreva esse comando."),
      outTicket,
    ],
  },
  {
    id: "seguir-linha",
    title: "Como o robô segue a linha",
    goal: "Explicar como o sensor distingue o preto do branco e usar isso para seguir uma linha.",
    subject: "Sensores",
    level: "7º ano em diante",
    moments: [
      m("abertura", "De olhos fechados", 5, "Estica uma corda no chão e pede silêncio", "Andam sobre a corda sem olhar", "Ande de olhos fechados com um pé sobre a corda.\nO que você faz quando percebe que saiu?", ["Corda de 3 metros"]),
      m("explicacao", "Quanta luz volta", 10, "Mostra a leitura do sensor sobre branco, preto e a borda", "Preveem o número antes de cada leitura", "O sensor ilumina o chão e mede quanta luz volta.\nO branco devolve muita, o preto devolve pouca. Na borda da linha, o valor fica no meio."),
      m("pratica", "Primeira pista", 25, "Circula e pergunta “o que você mudou?”", "Ajustam uma coisa por vez", "- Rode uma vez sem mudar nada\n- Mude só a velocidade e rode de novo\n- Mude só a força da curva\n- Anote qual ajuste ajudou mais", ["Um computador por dupla"], "iniciante"),
      m("conversa", "Rápido ou certeiro?", 5, "Pede o dado de cada grupo", "Comparam velocidade e acerto", "O robô mais rápido foi o que mais acertou? Por quê?"),
      outTicket,
    ],
  },
  {
    id: "distancia",
    title: "Andar exatamente 1 metro",
    goal: "Calcular quantas voltas a roda precisa dar para uma distância.",
    subject: "Matemática",
    level: "7º ano em diante",
    moments: [
      m("abertura", "Chute medido", 5, "Pergunta quantas voltas a roda dá em 1 metro e anota os chutes", "Chutam e justificam", "Quantas voltas a roda do robô dá em 1 metro? Escreva o seu chute.", ["Robô ou uma roda avulsa"]),
      m("explicacao", "A conta da roda", 10, "Marca a roda com fita e rola até completar uma volta", "Medem e comparam com a conta", "Em uma volta, a roda anda o comprimento da sua borda: 3,14 vezes o diâmetro.\nUma roda de 5,6 cm anda cerca de 17,6 cm por volta. Para 100 cm são 100 ÷ 17,6, quase 5,7 voltas.", ["Régua ou trena", "Fita adesiva"]),
      m("pratica", "Medir de verdade", 25, "Pede três medidas por tentativa", "Programam, medem e calculam a média", "- Meça o diâmetro da sua roda\n- Calcule as voltas para 1 metro\n- Rode três vezes e meça cada uma\n- Calcule a média e o erro", ["Um robô por grupo", "Trena"]),
      m("conversa", "Por que não deu 100?", 10, "Reúne os erros de todos no quadro", "Listam causas", "Pense em três causas: a roda escorrega, o diâmetro foi medido errado, o robô anda torto. Qual foi a do seu grupo?"),
      outTicket,
    ],
  },
  {
    id: "engrenagens",
    title: "Força ou velocidade",
    goal: "Escolher uma relação de engrenagens para a tarefa e prever o resultado.",
    subject: "Mecânica",
    level: "8º ano em diante",
    moments: [
      m("abertura", "Marcha da bicicleta", 5, "Pergunta qual marcha usam na subida", "Relacionam com a experiência", "Qual marcha você usa para subir uma ladeira? E no plano?"),
      m("explicacao", "Dentes contam", 10, "Gira um par de engrenagens e conta as voltas junto com a turma", "Contam voltas e dentes", "Uma engrenagem de 12 dentes move uma de 36. A pequena dá 3 voltas para a grande dar 1.\nA saída fica 3 vezes mais lenta e, sem contar o atrito, 3 vezes mais forte.", ["Um par de engrenagens de tamanhos diferentes"]),
      m("pratica", "O guincho", 25, "Dá o mesmo peso para todos", "Montam, medem o tempo e trocam a relação", "- Monte um guincho que levante o peso\n- Meça o tempo para subir 20 cm\n- Troque as engrenagens de lugar\n- O que mudou no tempo? Ele ainda levanta?", ["Um kit por grupo", "Um peso igual para todos", "Cronômetro"]),
      m("jogo", "Desafio surpresa", 10, "Dobra o peso no meio da tarefa", "Decidem o que mudar primeiro", "O peso dobrou! Qual relação vocês vão usar agora? Diga antes de testar."),
      outTicket,
    ],
  },
  {
    id: "decisoes",
    title: "Se acontecer, faça",
    goal: "Usar uma condição para o robô decidir sozinho.",
    subject: "Programação",
    level: "7º ano em diante",
    moments: [
      m("abertura", "Se você…", 5, "Fala frases com “se” e muda o ritmo", "Reagem só quando a condição vale", "Ouça com atenção: “se você está de tênis, levante; senão, bata uma palma”."),
      m("explicacao", "Se e senão", 10, "Desenha a decisão no quadro a partir do jogo", "Completam o desenho com exemplos do dia a dia", "Uma decisão tem uma pergunta e dois caminhos.\nSe tem obstáculo na frente, desvie. Senão, siga a linha.\nO robô repete a pergunta muitas vezes por segundo."),
      m("pratica", "Cruzamentos", 25, "Pergunta “qual foi a condição que valeu aqui?”", "Testam e explicam cada decisão do robô", "- Escreva o que o robô deve fazer em cada marcação\n- Rode e compare com o que você escreveu\n- Corrija uma decisão por vez", ["Um computador por dupla"], "intermediaria"),
      m("jogo", "Verdadeiro ou falso em pé", 5, "Lê condições com números: “a leitura é menor que 30”", "Escolhem um lado da sala", "O telão mostra uma leitura e uma condição. Vale ou não vale? Vá para o lado certo."),
      outTicket,
    ],
  },
  {
    id: "ponte",
    title: "A ponte de papel",
    goal: "Passar por um ciclo de projeto: ideia, teste, medida e nova versão.",
    subject: "Engenharia",
    level: "5º ano em diante",
    moments: [
      m("abertura", "Quanto aguenta?", 5, "Apoia uma folha entre dois livros e põe uma moeda", "Preveem quantas moedas aguenta", "Uma folha entre dois livros, a 20 cm um do outro. Quantas moedas ela aguenta? Escreva o seu chute.", ["Livros e moedas iguais"]),
      m("pratica", "Primeira versão", 15, "Limita a duas folhas e nenhuma cola", "Constroem e testam até cair", "- Use no máximo duas folhas\n- Conte as moedas até cair\n- Desenhe onde ela dobrou", ["Duas folhas por grupo"]),
      m("explicacao", "Por que dobrar ajuda", 5, "Compara uma folha lisa com uma sanfonada", "Explicam a diferença com as próprias palavras", "A folha lisa dobra fácil. Dobrada em sanfona, ela fica mais alta e difícil de entortar. A viga em I de um prédio usa a mesma ideia."),
      m("pratica", "Segunda versão", 15, "Pede que mudem uma coisa só", "Melhoram e medem de novo", "- Mude uma coisa só\n- Teste de novo e conte as moedas\n- Quantas vezes melhorou?", ["Mais duas folhas por grupo"]),
      m("conversa", "Volta pelas mesas", 10, "Organiza a visita entre grupos", "Explicam a mudança que mais funcionou", "Visite duas pontes. O que você copiaria de cada uma?"),
    ],
  },
  {
    id: "resgate",
    title: "Missão de resgate",
    goal: "Planejar um percurso com obstáculos antes de programar.",
    subject: "Projeto",
    level: "9º ano em diante",
    moments: [
      m("abertura", "O chamado", 5, "Lê o chamado e mostra o mapa da arena", "Marcam os três pontos mais difíceis", "Há vítimas do outro lado de um caminho destruído, e só o robô consegue passar.\nOlhe o mapa e marque os três trechos mais difíceis."),
      m("conversa", "Plano antes do código", 10, "Só libera o computador para quem tem o plano escrito", "Dividem o percurso e as funções", "- Divida o percurso em trechos\n- Diga o que o robô faz em cada um\n- Combine o que fazer se ele se perder", ["Mapa da arena impresso"]),
      m("pratica", "Ponte e resgate", 30, "Marca a metade do tempo e pergunta o que vão deixar de fora", "Programam por trecho e testam cada um", "- Faça um trecho funcionar antes de passar ao próximo\n- Guarde a versão que funcionou\n- Só depois tente salvar as vítimas", ["Um computador por grupo"], "avancada"),
      m("fechamento", "Relatório da missão", 10, "Pede uma falha e o que aprenderam com ela", "Apresentam em um minuto", "Conte em um minuto:\n- Até onde o robô chegou\n- Qual falha ensinou mais\n- O que mudaria na próxima missão"),
    ],
  },
];

/** Reparte o tempo da aula sem mudar a ordem: múltiplos de 5 e nada abaixo de 5. */
export function fitTo<T extends { minutes: number }>(moments: T[], total: number): T[] {
  if (!moments.length) return moments;
  const floor = 5;
  const target = Math.max(moments.length * floor, Math.round(total / 5) * 5);
  const sum = moments.reduce((s, x) => s + x.minutes, 0) || 1;
  const out = moments.map((x) => Math.max(floor, Math.round((x.minutes / sum) * target / 5) * 5));
  // O arredondamento sobra ou falta: acerta de 5 em 5 no maior momento.
  for (let diff = target - out.reduce((s, x) => s + x, 0); diff !== 0; diff += diff > 0 ? -5 : 5) {
    const i = out.indexOf(Math.max(...out));
    out[i] += diff > 0 ? 5 : -5;
  }
  return moments.map((x, i) => ({ ...x, minutes: out[i] }));
}
export const totalMinutes = (l: { minutes: number }[]) => l.reduce((s, x) => s + x.minutes, 0);
export const materialsOf = (l: { materials: string[] }[]) => [...new Set(l.flatMap((x) => x.materials.map((s) => s.trim()).filter(Boolean)))];

export function draftIssues(d: LessonDraft, minutes: number): string[] {
  if (!d.moments.length) return [];
  const out: string[] = [];
  const total = totalMinutes(d.moments);
  if (total > minutes) out.push(`Passa ${total - minutes} min da aula. Encurte um momento ou ajuste ao tempo.`);
  const active = totalMinutes(d.moments.filter((x) => x.kind !== "explicacao"));
  if (total >= 20 && active < total / 2) out.push("Mais da metade do tempo é explicação. Troque uma parte por prática ou conversa.");
  if (!d.moments.some((x) => x.kind === "pratica" || x.kind === "jogo")) out.push("Falta um momento em que a turma faz alguma coisa.");
  if (d.moments.at(-1)!.kind !== "fechamento" && d.moments.at(-1)!.kind !== "conversa") out.push("Termine com um fechamento: é quando a turma percebe o que aprendeu.");
  if (!d.goal.trim()) out.push("Escreva o objetivo. Ele abre o plano e a aula.");
  return out;
}
export const challengeOf = (x: Pick<Moment, "challenge">) => SIMULATOR_CHALLENGES.find((c) => c.id === x.challenge) ?? null;

const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
/** O rascunho volta do navegador: só o formato conhecido passa. */
export function readDraft(raw: unknown): LessonDraft {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(d.moments) ? (d.moments as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : [];
  return {
    title: s(d.title, 120),
    goal: s(d.goal, 300),
    className: s(d.className, 60),
    subject: s(d.subject, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(s(d.date, 10)) ? s(d.date, 10) : "",
    level: s(d.level, 60),
    moments: list.slice(0, MAX_MOMENTS).map((x, i) => ({
      id: s(x.id, 40) || `m${i}`,
      kind: Object.hasOwn(MOMENT_KINDS, s(x.kind, 20)) ? (x.kind as MomentKind) : "pratica",
      title: s(x.title, 80),
      minutes: typeof x.minutes === "number" && Number.isFinite(x.minutes) ? Math.min(240, Math.max(1, Math.round(x.minutes))) : 10,
      teacher: s(x.teacher, 400),
      students: s(x.students, 400),
      sheet: s(x.sheet, 2000),
      materials: Array.isArray(x.materials) ? x.materials.flatMap((v) => (typeof v === "string" && v.trim() ? [v.slice(0, 80)] : [])).slice(0, 12) : [],
      ...(SIMULATOR_CHALLENGES.some((c) => c.id === x.challenge) ? { challenge: x.challenge as Moment["challenge"] } : {}),
    })),
  };
}
