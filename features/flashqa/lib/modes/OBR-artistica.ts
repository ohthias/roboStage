import { Category, Question } from "@/features/flashqa/types";

/**
 * Perguntas do RECALL para a OBR Robótica Artística.
 * Treino para a Entrevista (25 min e 30% da nota na Nacional, 10 min e 40% na Estadual): a equipe explica os
 * quatro recursos, os robôs, a apresentação e o processo. As dicas seguem o
 * Manual Nacional v1.1 (set/2026). No dia, as perguntas são livres.
 */
export const OBR_ARTISTIC_QUESTIONS: Question[] = [
  /* ================= RECURSOS ================= */
  {
    id: "obr-art-rec-1",
    category: Category.OBR_ARTISTIC,
    text: "Quais são os quatro recursos que a equipe escolheu e por que esses?",
    hint: "Os mesmos do pôster e do vídeo. Diga o valor de cada um para a apresentação.",
  },
  {
    id: "obr-art-rec-2",
    category: Category.OBR_ARTISTIC,
    text: "Como os quatro recursos se integram e contribuem para a apresentação no palco?",
    hint: "O manual destaca a integração: mostre uma cena em que dois ou mais recursos trabalham juntos.",
  },
  {
    id: "obr-art-rec-3",
    category: Category.OBR_ARTISTIC,
    text: "Como o robô se locomove e mantém a trajetória com as juntas e irregularidades do piso?",
    hint: "Tração, encoders, giroscópio, velocidade e testes em piso parecido com MDF.",
  },
  {
    id: "obr-art-rec-4",
    category: Category.OBR_ARTISTIC,
    text: "Como o robô percebe pessoas ou o cenário e muda o próprio comportamento?",
    hint: "Gestos, som, proximidade. Tocar em sensor para avançar a apresentação não é recompensado.",
  },
  {
    id: "obr-art-rec-5",
    category: Category.OBR_ARTISTIC,
    text: "Como funciona o reconhecimento visual ou de áudio e como vocês calibram para o local?",
    hint: "Iluminação do palco, ruído da plateia, limiares e o que fazer se a leitura falhar.",
  },
  {
    id: "obr-art-rec-6",
    category: Category.OBR_ARTISTIC,
    text: "Como o robô sabe onde está no palco?",
    hint: "Marcadores só dentro do palco; estruturas metálicas podem afetar os sensores.",
  },
  {
    id: "obr-art-rec-7",
    category: Category.OBR_ARTISTIC,
    text: "Como funciona o mecanismo que pega ou agarra objetos durante a apresentação?",
    hint: "Etapas (alinhar, pegar, segurar, soltar), força, precisão e sensores envolvidos.",
  },

  /* ================= AUTONOMIA E COMUNICAÇÃO ================= */
  {
    id: "obr-art-aut-1",
    category: Category.OBR_ARTISTIC,
    text: "O robô é autônomo do início ao fim? Como ele é iniciado?",
    hint: "Início manual, por sensor ou controle remoto só no começo, visível aos juízes. Depois, nada de controle.",
  },
  {
    id: "obr-art-aut-2",
    category: Category.OBR_ARTISTIC,
    text: "Mostrem no código onde o robô decide mudar o comportamento a partir de um sensor.",
    hint: "Abra o programa e navegue até a decisão. Explique entrada, condição e ação.",
  },
  {
    id: "obr-art-aut-3",
    category: Category.OBR_ARTISTIC,
    text: "Como os robôs se comunicam entre si? Por que não usam Wi-Fi?",
    hint: "IR, Bluetooth ou ZigBee são permitidos; outros sinais de RF, como Wi-Fi, não.",
  },
  {
    id: "obr-art-aut-4",
    category: Category.OBR_ARTISTIC,
    text: "O que acontece se a comunicação entre os robôs falhar no meio da apresentação?",
    hint: "Plano B: tempo limite, rotina segura, sincronização por música ou por sensor.",
  },
  {
    id: "obr-art-aut-5",
    category: Category.OBR_ARTISTIC,
    text: "Como o cenário interage com os robôs?",
    hint: "Enfeite interativo usa sensor ou comunicação. Cenário só estático não é incentivado.",
  },
  {
    id: "obr-art-aut-6",
    category: Category.OBR_ARTISTIC,
    text: "Como os robôs sincronizam os movimentos com a música ou o vídeo?",
    hint: "Marcações de tempo, detecção de som, sinal de início e testes com o arquivo final.",
  },

  /* ================= CONSTRUÇÃO E SEGURANÇA ================= */
  {
    id: "obr-art-con-1",
    category: Category.OBR_ARTISTIC,
    text: "Os robôs foram projetados pela equipe? Como chegaram a esse design?",
    hint: "Não vale seguir instruções de kit. Conte esboços, versões e por que mudaram.",
  },
  {
    id: "obr-art-con-2",
    category: Category.OBR_ARTISTIC,
    text: "Por que o robô tem esse tamanho e esse peso?",
    hint: "Os membros precisam carregá-lo sem os tutores. Robô maior não garante nota maior.",
  },
  {
    id: "obr-art-con-3",
    category: Category.OBR_ARTISTIC,
    text: "Como vocês cuidam das baterias e dos cabos?",
    hint: "Sem bateria de chumbo-ácido, transporte em embalagem segura, cabos presos, parada de emergência.",
  },
  {
    id: "obr-art-con-4",
    category: Category.OBR_ARTISTIC,
    text: "Que riscos mecânicos vocês identificaram e como resolveram?",
    hint: "Pontos de esmagamento, bordas afiadas, risco de tropeço, atuadores adequados.",
  },
  {
    id: "obr-art-con-5",
    category: Category.OBR_ARTISTIC,
    text: "Como a fantasia ou o figurino do robô afeta os sensores e a movimentação?",
    hint: "Sensores livres, peso extra, aquecimento e acesso rápido para manutenção.",
  },

  /* ================= APRESENTAÇÃO E PALCO ================= */
  {
    id: "obr-art-pal-1",
    category: Category.OBR_ARTISTIC,
    text: "Qual é a história da apresentação e qual é o papel de cada robô?",
    hint: "Resuma em 30 segundos e ligue cada robô a uma cena.",
  },
  {
    id: "obr-art-pal-2",
    category: Category.OBR_ARTISTIC,
    text: "Como vocês usam os 7 minutos no palco?",
    hint: "Montagem, 3-2-1, apresentação, desmontagem e palco limpo. O tempo corre desde o chamado.",
  },
  {
    id: "obr-art-pal-3",
    category: Category.OBR_ARTISTIC,
    text: "A apresentação fica entre 1:30 e 5:00 mesmo se houver um reinício?",
    hint: "Os reinícios contam no tempo, e cada um por responsabilidade da equipe tira 3 pontos.",
  },
  {
    id: "obr-art-pal-4",
    category: Category.OBR_ARTISTIC,
    text: "Como os membros no palco ajudam a apresentação sem tirar a atenção dos robôs?",
    hint: "Não bloquear a visão, não ficar de costas para o público, movimentos que valorizam os robôs.",
  },
  {
    id: "obr-art-pal-5",
    category: Category.OBR_ARTISTIC,
    text: "Como vocês levam a música e o vídeo, e o que fazem se o arquivo falhar?",
    hint: "Cabo P2/HDMI ou pen drive com o nome da equipe (MP3, ou MP4 com áudio e vídeo juntos) e uma cópia reserva.",
  },
  {
    id: "obr-art-pal-6",
    category: Category.OBR_ARTISTIC,
    text: "Como o robô lida com a luz e as condições do palco no dia?",
    hint: "Calibração no local, piso branco não brilhante, juntas e possíveis irregularidades.",
  },

  /* ================= DESENVOLVIMENTO E INOVAÇÃO ================= */
  {
    id: "obr-art-dev-1",
    category: Category.OBR_ARTISTIC,
    text: "Qual foi o maior problema técnico do projeto e como vocês resolveram?",
    hint: "Problema, como investigaram a causa, a solução e como testaram.",
  },
  {
    id: "obr-art-dev-2",
    category: Category.OBR_ARTISTIC,
    text: "Que testes vocês fizeram e como registraram os resultados?",
    hint: "Fotos, vídeos, tabelas, gráficos e versões do código.",
  },
  {
    id: "obr-art-dev-3",
    category: Category.OBR_ARTISTIC,
    text: "O que há de inovador no projeto de vocês?",
    hint: "Tecnologia nova, ou tecnologia conhecida usada de um jeito diferente, com evidências.",
  },
  {
    id: "obr-art-dev-4",
    category: Category.OBR_ARTISTIC,
    text: "Algum robô ou componente já foi apresentado em competição anterior? O que mudou?",
    hint: "Informe os juízes e mostre a documentação das mudanças substanciais.",
  },
  {
    id: "obr-art-dev-5",
    category: Category.OBR_ARTISTIC,
    text: "Como vocês chegaram à ideia da apresentação?",
    hint: "Originalidade: copiar robôs, figurinos ou movimentos de outra equipe pode desclassificar.",
  },

  /* ================= EQUIPE ================= */
  {
    id: "obr-art-eq-1",
    category: Category.OBR_ARTISTIC,
    text: "Quem fez cada parte do projeto? Cada um pode explicar a sua?",
    hint: "Todos devem responder sobre a própria parte. Adultos não programam nem constroem.",
  },
  {
    id: "obr-art-eq-2",
    category: Category.OBR_ARTISTIC,
    text: "O que vocês vão mostrar aos juízes na entrevista para provar o que explicaram?",
    hint: "Robôs físicos, estruturas do palco, programas, CAD/CAM, PCB, pôster e diagramas.",
  },
  {
    id: "obr-art-eq-3",
    category: Category.OBR_ARTISTIC,
    text: "O que a equipe aprendeu com o projeto e quer compartilhar com outras equipes?",
    hint: "O manual valoriza compartilhar conhecimento e ajudar outras equipes.",
  },
];
