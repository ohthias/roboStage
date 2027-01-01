/**
 * Montar aula: momentos prontos e aulas inteiras de robótica. Um momento diz o
 * que o professor faz, o que a turma faz e o que aparece na aula dos alunos.
 * Vira um plano e uma aula do Engrena (`build-lesson.ts`), que se editam como
 * qualquer página.
 */
import { DEFAULT_LOOK, THEMES, type Theme } from "./slides";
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
  /** O que a turma lê, no formato de `sheet.ts`. */
  sheet: string;
  materials: string[];
  challenge?: SimulatorChallenge["id"];
};
export type LessonDraft = { title: string; goal: string; className: string; subject: string; date: string; level: string; /** visual do telão */ theme: Theme; moments: (Moment & { id: string })[] };
export const MAX_MOMENTS = 12;

const m = (kind: MomentKind, title: string, minutes: number, teacher: string, students: string, sheet: string, materials: string[] = [], challenge?: Moment["challenge"]): Moment => ({ kind, title, minutes, teacher, students, sheet, materials, ...(challenge ? { challenge } : {}) });

/** Servem em qualquer tema: o professor completa com o assunto do dia. */
export const MOMENTS: readonly Moment[] = [
  m("abertura", "Pergunta na parede", 5, "Projeta uma pergunta e espera um minuto antes de ouvir respostas", "Pensam em silêncio, contam para a dupla e depois para a turma", "Leia a pergunta do telão e pense sozinho por um minuto.\nDepois conte para a sua dupla. Vocês concordam?", []),
  m("abertura", "Robô humano", 10, "Escolhe um aluno para ser o robô e obedece só ao que foi dito, ao pé da letra", "Dão comandos curtos para o robô atravessar a sala", "Um colega é o robô e só entende comandos exatos: “dê 2 passos”, “vire à direita”.\n- Levem o robô até a porta\n- Anotem o comando que deu errado\n- Escrevam de novo, sem deixar dúvida", ["Fita para marcar o caminho no chão"]),
  m("abertura", "O que deu errado?", 5, "Mostra um vídeo ou uma foto de um robô que falhou", "Levantam causas possíveis", "Veja o robô do telão. Ele não fez o que devia.\n- Escreva duas causas possíveis\n- Marque a que você testaria primeiro", ["Foto ou vídeo de uma falha"]),
  m("abertura", "Quem lembra?", 5, "Projeta a pergunta da aula passada e espera antes de abrir a resposta", "Respondem sem olhar o caderno", "Sem olhar o caderno: qual foi a ideia principal da última aula?\n= Escreva aqui a resposta. No telão, ela só aparece quando você tocar."),
  m("abertura", "Número misterioso", 5, "Mostra o número e deixa a turma chutar o que ele mede", "Chutam e justificam", "17,6 cm\nO que este número mede no robô?\n---\nÉ quanto o robô anda em uma volta de uma roda de 5,6 cm de diâmetro."),
  m("explicacao", "Mostrar funcionando", 10, "Faz ao vivo, erra de propósito uma vez e pede ajuda para corrigir", "Preveem o que vai acontecer antes de cada teste", "Antes de cada teste, escreva o que você acha que vai acontecer.\nDepois compare com o que aconteceu.", ["Robô montado ou simulador no telão"]),
  m("explicacao", "Explicação curta", 10, "Explica uma ideia só, com um exemplo", "Anotam com as próprias palavras", "Escreva aqui a ideia principal, com um exemplo.", []),
  m("explicacao", "Palavra nova", 5, "Diz a palavra, dá um exemplo e pede outro", "Criam um exemplo próprio", "Escreva aqui o que a palavra quer dizer, em uma frase.\n> Um exemplo que a turma já viveu.\n---\nAgora é a sua vez: qual exemplo você daria?"),
  m("explicacao", "Lado a lado", 10, "Compara duas soluções e só depois diz qual usaria", "Escolhem uma e defendem", ":: Solução 1\n* Uma vantagem\n* Uma desvantagem\n:: Solução 2\n* Uma vantagem\n* Uma desvantagem\n---\nQual você usaria no seu robô? Por quê?"),
  m("explicacao", "Ler um programa", 10, "Lê linha por linha e pergunta o que vem depois", "Preveem antes de rodar", "```\nrepetir 4 vezes:\n    andar 20 cm\n    virar 90 graus\n```\nQue desenho o robô faz no chão?\n= Um quadrado com 20 cm de lado."),
  m("pratica", "Desafio no simulador", 20, "Circula, pergunta “o que você mudou?” e não toca no teclado", "Testam, mudam uma coisa por vez e anotam", "Tudo roda no navegador, sem conta e sem robô.\n- Rode uma vez sem mudar nada\n- Mude uma coisa só e rode de novo\n- Anote o que cada mudança fez", ["Um computador por dupla, com internet"], "iniciante"),
  m("pratica", "Mão na massa", 25, "Define o critério de pronto e avisa quando faltar metade do tempo", "Constroem, testam e ajustam em grupo", "- Combinem quem constrói, quem testa e quem anota\n- Façam a primeira versão em 10 minutos, mesmo feia\n- Testem três vezes antes de mudar", ["Um kit por grupo", "Folha para anotar os testes"]),
  m("pratica", "Rodízio de estações", 30, "Monta três estações e marca a troca a cada 10 minutos", "Passam por todas, com uma tarefa em cada", "São três estações. Troquem quando o tempo do telão zerar.\n- Estação 1: montar\n- Estação 2: programar\n- Estação 3: testar e medir", ["Três mesas com a tarefa escrita"]),
  m("pratica", "Passo a passo", 20, "Só passa ao próximo passo quando todos os grupos chegarem", "Montam juntos, um passo por vez", "1. Separe as peças\n2. Monte a base\n3. Ligue os motores\n4. Teste antes de continuar", ["Um kit por grupo"]),
  m("pratica", "Piloto e copiloto", 20, "Marca a troca a cada 5 minutos", "Um digita, o outro lê e aponta erros; depois trocam", ":: Piloto\n* Digita\n* Diz em voz alta o que está fazendo\n:: Copiloto\n* Lê cada linha\n* Avisa antes de o erro acontecer\n---\nTroquem de lugar quando o tempo zerar.", ["Um computador por dupla"]),
  m("pratica", "Ache o erro", 10, "Mostra um programa que falha e não dá pistas nos primeiros minutos", "Procuram a causa e propõem uma correção", "```\nrepetir 4 vezes:\n    andar 20 cm\nvirar 90 graus\n```\nEra para o robô fazer um quadrado. O que ele faz?\n= Anda reto quatro vezes e vira só no fim. A curva precisa estar dentro da repetição."),
  m("pratica", "Tabela de testes", 15, "Preenche a tabela no telão com o dado de cada grupo", "Testam três vezes e informam o resultado", "| Grupo | Teste 1 | Teste 2 | Teste 3 |\n| 1 | | | |\n| 2 | | | |\n| 3 | | | |", ["Cronômetro ou trena"]),
  m("jogo", "Quiz rápido", 10, "Usa o placar do telão e pede o porquê antes de abrir a resposta", "Votam em grupo, com a letra levantada", "Sobre qual superfície o sensor lê mais luz?\na) Preta\nb) Branca\nc) Tanto faz\n= Letra B. O branco devolve mais luz.\n---\nSe a roda dobra de diâmetro, em uma volta o robô anda…\na) A mesma distância\nb) O dobro\nc) A metade\n= Letra B. A distância de uma volta é 3,14 vezes o diâmetro.\n---\nQual comando não deixa dúvida?\na) Ande um pouco\nb) Ande até ali\nc) Ande 20 cm\n= Letra C. É o único que diz quanto.", ["Placas A, B e C por grupo"]),
  m("jogo", "Mito ou verdade", 5, "Lê a frase e conta os votos antes da resposta", "Votam e explicam", "> Robô mais rápido sempre faz mais pontos.\na) Verdade\nb) Mito\n= Mito. Se a velocidade faz o robô errar, ele perde mais tempo repetindo."),
  m("jogo", "Corrida de comandos", 10, "Fala um objetivo; o grupo que escrever o programa mais curto que funciona pontua", "Escrevem no papel e defendem a resposta", "O telão mostra um objetivo. Escrevam o programa com o menor número de comandos.\nSó vale se funcionar.", ["Papel e caneta por grupo"]),
  m("jogo", "Verdadeiro ou falso em pé", 5, "Lê afirmações; cada lado da sala é uma resposta", "Vão para o lado que escolhem e explicam por quê", "Ouça a frase e vá para um lado da sala: verdadeiro ou falso.\nEsteja pronto para explicar a sua escolha.", []),
  m("jogo", "Desafio surpresa", 10, "Muda uma regra no meio: menos tempo, uma peça a menos, outra pista", "Adaptam o que já fizeram", "A regra mudou! Leia no telão.\n- O que do seu robô continua servindo?\n- O que é preciso mudar primeiro?", []),
  m("conversa", "Volta pelas mesas", 10, "Organiza a visita entre grupos", "Metade explica, metade visita e deixa uma pergunta", "- Visite duas mesas\n- Deixe uma pergunta em cada uma\n- Volte e responda às que deixaram na sua", ["Papel adesivo"]),
  m("conversa", "Defender uma escolha", 10, "Pergunta “como vocês sabem?” até aparecer um teste", "Mostram o dado que sustentou a decisão", "Escolha uma decisão do seu grupo.\nQual teste mostrou que ela era boa?", []),
  m("fechamento", "Semáforo", 5, "Conta as cores e anota quem precisa de ajuda na próxima aula", "Mostram a cor que combina com o que entenderam", ":: Verde\nEntendi e consigo explicar.\n:: Amarelo\nEntendi, mas ainda erro.\n:: Vermelho\nPreciso ver de novo.", ["Três cartões de cor por aluno"]),
  m("fechamento", "Antes e depois", 5, "Retoma os chutes do começo da aula", "Comparam o que pensavam com o que sabem agora", ":: Eu achava que\nEscreva o seu chute do começo da aula.\n:: Agora eu sei que\nEscreva o que mudou."),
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
    id: "ultrassom",
    title: "O robô que enxerga com som",
    goal: "Explicar como o sensor ultrassônico mede distância e usar isso para parar antes da parede.",
    subject: "Sensores",
    level: "8º ano em diante",
    moments: [
      m("abertura", "Eco", 5, "Bate palma e pergunta quem já ouviu eco", "Contam onde ouviram", "Onde você já ouviu eco? O que é preciso para ele acontecer?"),
      m("explicacao", "Tempo vira distância", 10, "Faz a conta com a turma, um passo por vez", "Refazem a conta com outro tempo", "340 m/s\nÉ mais ou menos a velocidade do som no ar.\n---\n1. O sensor emite um som que não ouvimos\n2. O som bate no obstáculo e volta\n3. O sensor mede o tempo de ida e volta\n4. Metade desse tempo vezes a velocidade dá a distância\n---\nO som levou 0,002 segundo para ir e voltar. A que distância está a parede?\n= Metade do tempo é 0,001 s. 340 × 0,001 = 0,34 m, ou 34 cm."),
      m("pratica", "Parar a 10 cm", 25, "Pede três medidas por tentativa", "Programam, medem com a régua e ajustam", "! O robô anda até a parede e para a 10 cm dela.\n- Rode três vezes e meça cada parada\n- Dobre a velocidade e meça de novo\n- Descubra por que ele passa do ponto\n---\n| Velocidade | Teste 1 | Teste 2 | Teste 3 |\n| Baixa | | | |\n| Dobro | | | |", ["Robô com sensor ultrassônico", "Régua"]),
      m("conversa", "O que engana o sensor?", 5, "Mostra uma almofada e uma placa inclinada", "Preveem e testam", ":: Almofada\nO tecido absorve parte do som.\n:: Placa inclinada\nO som volta para outro lado.\n---\nOnde isso atrapalharia o robô na competição?", ["Almofada", "Placa lisa"]),
      outTicket,
    ],
  },
  {
    id: "variaveis",
    title: "A memória do robô",
    goal: "Usar uma variável para contar e decidir.",
    subject: "Programação",
    level: "7º ano em diante",
    moments: [
      m("abertura", "A caixa com etiqueta", 5, "Põe bolinhas em uma caixa com o nome “voltas”", "Dizem quanto há na caixa a cada mudança", "Uma variável é uma caixa com nome. Dentro dela cabe um valor de cada vez."),
      m("explicacao", "Guardar, somar, comparar", 10, "Lê o programa e pede o valor depois de cada linha", "Escrevem o valor em cada passo", "```\nvoltas = 0\nrepetir 3 vezes:\n    dar uma volta\n    voltas = voltas + 1\n```\nQuanto vale voltas no fim?\n= 3. Ela começa em 0 e ganha 1 a cada repetição."),
      m("pratica", "Contar linhas", 25, "Circula e pergunta quanto vale a variável agora", "Programam o robô para parar na terceira linha", "! O robô anda e para em cima da terceira linha preta.\n- Crie a variável linhas e comece em 0\n- Some 1 a cada linha nova\n- Pare quando chegar a 3\n---\nO robô contou a mesma linha várias vezes. Por quê?\n= Ele lê muitas vezes por segundo. É preciso esperar voltar ao branco antes de contar de novo.", ["Pista com três linhas"]),
      m("jogo", "Ache o erro", 5, "Dá um minuto por grupo", "Procuram a causa", "```\nrepetir 3 vezes:\n    pontos = 0\n    pontos = pontos + 10\n```\nPor que o placar termina em 10 e não em 30?\n= Os pontos voltam a 0 em cada repetição. O pontos = 0 vai antes do repetir."),
      outTicket,
    ],
  },
  {
    id: "equilibrio",
    title: "Por que o robô tomba",
    goal: "Encontrar o centro de massa e mudar a montagem para o robô não tombar.",
    subject: "Mecânica",
    level: "8º ano em diante",
    moments: [
      m("abertura", "Equilibrar a régua", 5, "Pede para equilibrar uma régua no dedo, com e sem uma borracha na ponta", "Procuram o ponto e contam o que mudou", "Equilibre a régua em um dedo. Agora ponha uma borracha em uma ponta.\nPara onde o ponto foi?", ["Régua e borracha por dupla"]),
      m("explicacao", "A regra da base", 10, "Inclina uma caixa devagar até tombar", "Marcam o momento em que ela cai", "O centro de massa é o ponto em que o peso se equilibra.\n---\n:: Fica de pé\nA linha que desce do centro de massa cai dentro da base.\n:: Tomba\nA linha cai fora da base.", ["Uma caixa"]),
      m("pratica", "Teste da rampa", 25, "Aumenta a inclinação igual para todos", "Mudam uma coisa e testam de novo", "1. Suba a rampa e marque onde o robô tomba\n2. Mude só a altura da bateria\n3. Teste de novo\n4. Mude só a distância entre as rodas\n---\n| Mudança | Inclinação em que tombou |\n| Nenhuma | |\n| Bateria mais baixa | |\n| Rodas mais afastadas | |", ["Um robô por grupo", "Rampa que muda de inclinação"]),
      m("conversa", "Defender uma escolha", 5, "Pergunta qual teste mostrou isso", "Mostram o dado", "Qual mudança ajudou mais? Qual teste mostrou?"),
      outTicket,
    ],
  },
  {
    id: "ajuste",
    title: "Curva sem balanço",
    goal: "Ajustar o quanto o robô corrige para seguir a linha sem balançar.",
    subject: "Programação",
    level: "9º ano em diante",
    moments: [
      m("abertura", "Volante de carro", 5, "Imita um motorista que vira demais e outro que vira de menos", "Descrevem o que acontece com o carro", "O que acontece se você vira demais o volante para corrigir? E se vira de menos?"),
      m("explicacao", "Erro e correção", 10, "Desenha a linha e marca o erro em três posições", "Calculam a correção em cada uma", "```\nerro = leitura - alvo\ncorreção = erro × ganho\nmotor esquerdo = velocidade + correção\nmotor direito = velocidade - correção\n```\nCom alvo 50, leitura 60 e ganho 2, quanto vale a correção?\n= Erro 10, correção 20. O sinal diz o lado; em alguns robôs é preciso trocá-lo.\n---\n:: Ganho pequeno\nCorrige devagar e perde a curva.\n:: Ganho grande\nCorrige demais e balança."),
      m("pratica", "Achar o ganho", 25, "Pede um valor por vez, sempre anotado", "Testam, anotam e escolhem", "1. Comece com um ganho bem pequeno\n2. Dobre até o robô começar a balançar\n3. Volte para um valor um pouco menor\n4. Só então aumente a velocidade\n---\n| Ganho | Perde a curva? | Balança? |\n| | | |\n| | | |\n| | | |", ["Robô com sensor de luz ou o simulador"]),
      m("conversa", "O ganho de cada um", 5, "Anota os valores no quadro", "Comparam robôs diferentes", "Por que o melhor ganho do seu grupo não serve para o robô do outro?"),
      outTicket,
    ],
  },
  {
    id: "apresentacao",
    title: "Contar o projeto em 3 minutos",
    goal: "Apresentar o robô com um problema, uma decisão e um dado.",
    subject: "Comunicação",
    level: "6º ano em diante",
    moments: [
      m("abertura", "Duas apresentações", 5, "Lê as duas aberturas em voz alta", "Dizem qual prende mais e por quê", ":: Abertura 1\n“Nosso robô tem dois motores e três sensores.”\n:: Abertura 2\n“Na primeira rodada, o robô caiu da mesa. Aqui está o que mudamos.”"),
      m("explicacao", "As três peças", 5, "Dá um exemplo de cada uma", "Procuram as três no próprio projeto", "1. O problema que apareceu\n2. A decisão que vocês tomaram\n3. O dado que mostrou que funcionou"),
      m("pratica", "Escrever e ensaiar", 25, "Marca 3 minutos em cada ensaio", "Escrevem, ensaiam e cortam o que sobra", "- Escreva uma frase para cada peça\n- Combine quem fala o quê\n- Ensaie com o tempo do telão\n- Corte até caber em 3 minutos", ["Folha por grupo"]),
      m("jogo", "Pergunta de juiz", 10, "Sorteia grupo e pergunta", "Respondem com um dado, não com uma opinião", "Como vocês sabem que esta versão é melhor?\n---\nO que vocês tentaram e não deu certo?\n---\nSe tivessem mais uma semana, o que mudariam?"),
      m("fechamento", "Um elogio, uma ideia", 5, "Organiza a troca entre grupos", "Escrevem para o grupo que apresentou antes", ":: Funcionou\nUma coisa que prendeu a sua atenção.\n:: Experimente\nUma mudança para a próxima vez."),
    ],
  },
  {
    id: "slides",
    title: "Aula em slides, para preencher",
    goal: "Troque este texto pelo que a turma vai conseguir fazer.",
    subject: "Modelo",
    level: "Qualquer ano",
    moments: [
      m("abertura", "Para começar", 5, "Projeta a pergunta e espera antes de ouvir", "Pensam sozinhos, depois em dupla", "Qual pergunta a turma ainda não sabe responder?"),
      m("explicacao", "A ideia do dia", 10, "Explica uma ideia só, com um exemplo", "Anotam com as próprias palavras", "Escreva a ideia em uma frase curta.\n---\n:: Funciona\nUm exemplo.\n:: Não funciona\nUm contraexemplo.\n---\n1. Primeiro passo\n2. Segundo passo\n3. Terceiro passo"),
      m("pratica", "Agora é com vocês", 25, "Define o que conta como pronto", "Fazem em grupo e testam", "! Escreva a missão em uma frase.\n- O que precisa funcionar\n- Quantas vezes seguidas\n- O que anotar\n---\n| Teste | O que mudou | Resultado |\n| 1 | | |\n| 2 | | |"),
      m("jogo", "Conferir", 5, "Pede o porquê antes de abrir a resposta", "Votam em grupo", "Escreva a pergunta do quiz.\na) Primeira opção\nb) Segunda opção\nc) Terceira opção\n= Escreva a letra certa e o motivo."),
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
    theme: Object.hasOwn(THEMES, s(d.theme, 20)) ? (d.theme as Theme) : DEFAULT_LOOK.theme,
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
