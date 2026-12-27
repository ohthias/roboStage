import type { ExamKind } from "@/db/schema";
import type { QuestionInput } from "./exam-core";

/**
 * Modelos rápidos. `own` são questões autorais já prontas; `draw` sorteia do
 * banco da OBR Teórica. As regras mudam a cada temporada, então aquele modelo
 * traz só as perguntas: quem conhece o manual preenche as alternativas (a
 * prova não abre enquanto houver alternativa em branco).
 */
export type ExamModel = {
  id: string;
  title: string;
  description: string;
  kind: ExamKind;
  durationMinutes: number | null;
  own: QuestionInput[];
  draw?: { theme?: string; levels: number[]; count: number };
};

const q = (theme: string, statement: string, options: string[], explanation: string): QuestionInput => ({ theme, difficulty: "facil", statement, options, correct: 0, explanation });
const blank = (statement: string): QuestionInput => q("Regras", statement, ["", "", "", ""], "");

const SAFETY = [
  q("Segurança", "Uma bateria de lítio do robô está estufada. O que fazer?", ["Parar de usar, afastar de materiais inflamáveis e avisar o adulto responsável", "Furar com cuidado para o gás sair", "Carregar devagar até ela voltar ao normal", "Apertar com fita e usar só nos treinos"], "Bateria estufada pode pegar fogo. Ela não volta ao normal: precisa ser isolada e descartada em um ponto de coleta."),
  q("Segurança", "Antes de trocar a fiação do robô, qual é o primeiro passo?", ["Desligar o robô e desconectar a bateria", "Colocar o robô em modo de espera", "Segurar as rodas com a mão", "Diminuir a potência dos motores no código"], "Com a bateria conectada ainda há energia nos fios, e um toque errado causa curto ou liga um motor."),
  q("Segurança", "Quem vai cortar ou furar uma peça precisa usar:", ["Óculos de proteção, com a peça bem presa", "Luvas de pano, segurando a peça com a outra mão", "Fones de ouvido com música", "Óculos de sol, se estiver perto da janela"], "Lascas voam para os olhos. A peça presa não gira, e a mão fica longe da ferramenta."),
  q("Segurança", "Para testar um programa novo que move uma garra, o mais seguro é:", ["Avisar quem está perto, afastar as mãos e saber como parar o robô", "Testar com a mão na garra para sentir a força", "Começar com a velocidade máxima", "Deixar o robô na beira da mesa"], "Programa novo pode fazer o que ninguém espera. Mãos longe e um jeito rápido de parar evitam acidentes."),
  q("Segurança", "Depois de soldar, onde o ferro de solda deve ficar?", ["No suporte dele, desligado da tomada se ninguém for usar", "Deitado sobre a bancada", "Dentro da caixa de ferramentas", "Na mão de quem está ao lado"], "A ponta continua quente por vários minutos. O suporte evita queimadura e incêndio."),
  q("Segurança", "Alguém derramou água na bancada com o robô ligado. O que vem primeiro?", ["Desligar a energia sem encostar na parte molhada", "Secar o robô ligado com um pano", "Continuar e secar depois", "Virar o robô para a água escorrer"], "Água e eletricidade juntas causam curto e choque. A energia sai primeiro; a limpeza vem depois."),
];

export const EXAM_MODELS: ExamModel[] = [
  {
    id: "regras",
    title: "Regras da temporada",
    description: "Perguntas que toda equipe precisa saber de cor. Preencha com o manual da sua liga.",
    kind: "prova",
    durationMinutes: 15,
    own: [
      blank("Quanto tempo dura uma partida (ou rodada) nesta temporada?"),
      blank("Quais são os limites de tamanho do robô na inspeção?"),
      blank("Em que situação a equipe perde pontos ou recebe penalidade?"),
      blank("Quando a equipe pode tocar no robô durante a partida?"),
      blank("Qual missão ou tarefa vale mais pontos?"),
      blank("O que decide a classificação em caso de empate?"),
    ],
  },
  { id: "seguranca", title: "Segurança na oficina", description: "Baterias, ferramentas, solda e testes com o robô ligado. Pronta para usar.", kind: "prova", durationMinutes: 10, own: SAFETY },
  { id: "programacao", title: "Programação", description: "10 questões do banco: lógica, laços, condições e leitura de código.", kind: "prova", durationMinutes: 25, own: [], draw: { theme: "Programação", levels: [2, 3, 4, 5], count: 10 } },
  { id: "revisao", title: "Revisão antes da competição", description: "15 questões do banco, com todos os temas, mais 3 de segurança.", kind: "simulado", durationMinutes: 35, own: SAFETY.slice(0, 3), draw: { levels: [3, 4], count: 15 } },
];
export const modelById = (id: string | null | undefined) => EXAM_MODELS.find((m) => m.id === id) ?? null;
