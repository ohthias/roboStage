/**
 * Os recursos apresentados em /recursos: para que serve, como se usa e quem usa.
 * Dados puros. `tests/home-audiences.test.ts` confere links e tipos de conta.
 * Recurso com regra de acesso leva `capability`; quem pode vem de lá, não daqui.
 */
import { ClipboardCheck, Clock, Cuboid, FlaskConical, NotebookPen, Radio, Bot, Trophy, type LucideIcon } from "lucide-react";
import type { Tone } from "@robostage/stageui";
import { personasWith, type Capability } from "@/features/account/lib/capabilities";
import type { AudienceId } from "@/features/home/lib/audiences";

export type DemoId = "prova" | "pontuador" | "timer" | "simulador" | "labtest" | "telao" | "quickbrick";

export type Resource = {
  id: string;
  title: string;
  icon: LucideIcon;
  tone: Tone;
  /** A situação em que a pessoa procura isto. */
  when: string;
  steps: [string, string, string];
  /** Quem aproveita mais; com `capability`, só fica quem a conta permite. */
  audiences: AudienceId[];
  capability?: Capability;
  access: string;
  open: { label: string; href: string };
  more?: { label: string; href: string };
  demo?: DemoId;
};

export const RESOURCES: Resource[] = [
  {
    id: "pontuador",
    title: "Pontuador",
    icon: Trophy,
    tone: "primary",
    when: "Para saber quanto vale a rodada, sem planilha nem conta de cabeça.",
    steps: ["Abra o pontuador da sua liga e temporada.", "Marque o que o robô conseguiu em cada missão.", "Leia o total, que muda a cada marcação."],
    audiences: ["competidor", "mentor_tecnico", "organizador", "entusiasta"],
    access: "Abre sem conta.",
    open: { label: "Pontuar BIOGLOW", href: "/fll/score/bioglow" },
    more: { label: "Pontuar OBR", href: "/obr/score" },
    demo: "pontuador",
  },
  {
    id: "timers",
    title: "Timers",
    icon: Clock,
    tone: "secondary",
    when: "Para treinar com o tempo do torneio, com alerta sonoro.",
    steps: ["Escolha o tipo: round, avaliação ou livre.", "Aperte iniciar e deixe a tela à vista da equipe.", "Reinicie e repita até a rodada caber no tempo."],
    audiences: ["competidor", "mentor_tecnico", "professor", "organizador"],
    access: "Abre sem conta.",
    open: { label: "Abrir o timer do round", href: "/fll/timers/robot-game" },
    more: { label: "Timer da OBR", href: "/obr/timers/round" },
    demo: "timer",
  },
  {
    id: "provas",
    title: "Provas e simulados",
    icon: ClipboardCheck,
    tone: "accent",
    when: "Para ver o que a turma aprendeu, com correção automática.",
    steps: ["O professor monta a prova com questões próprias ou do banco.", "A turma entra com um código de 6 caracteres.", "A nota e o gabarito aparecem na hora que o professor escolheu."],
    audiences: ["aluno", "professor", "mentor_tecnico", "entusiasta"],
    capability: "exams.create",
    access: "Criar pede conta. Para responder, o professor escolhe se pede login.",
    open: { label: "Entrar com código", href: "/prova" },
    more: { label: "Criar uma prova", href: "/dashboard/ensino/provas" },
    demo: "prova",
  },
  {
    id: "simulador",
    title: "Simulador da OBR",
    icon: Bot,
    tone: "secondary",
    when: "Para programar o Resgate sem ter um robô na mesa.",
    steps: ["Escolha uma arena pronta ou a que você criou.", "Monte o programa com blocos ou escreva em C++.", "Rode, veja onde o robô errou e ajuste."],
    audiences: ["aluno", "competidor", "mentor_tecnico", "professor", "entusiasta"],
    access: "Abre sem conta. No celular dá para rodar; para programar, use um computador.",
    open: { label: "Abrir o simulador", href: "/obr/simulador" },
    more: { label: "Criar uma arena", href: "/obr/quickbrick/criador-de-arenas" },
    demo: "simulador",
  },
  {
    id: "labtest",
    title: "LabTest",
    icon: FlaskConical,
    tone: "primary",
    when: "Para descobrir se a saída do robô é confiável, e não só se deu certo uma vez.",
    steps: ["Crie um teste para uma saída, um motor ou um sensor.", "Registre cada tentativa logo depois que ela acontece.", "Compare as versões e fique com a que acerta mais."],
    audiences: ["competidor", "mentor_tecnico", "entusiasta"],
    capability: "labtest",
    access: "Pede conta.",
    open: { label: "Conhecer o LabTest", href: "/labtest" },
    more: { label: "Criar um teste", href: "/dashboard/labtest" },
    demo: "labtest",
  },
  {
    id: "quickbrick",
    title: "QuickBrick Studio",
    icon: Cuboid,
    tone: "secondary",
    when: "Para desenhar o plano antes de gastar bateria.",
    steps: ["Abra a ferramenta da sua liga: arena, trajetória ou matriz.", "Desenhe por cima da mesa ou da arena.", "Exporte ou volte depois para mudar o plano."],
    audiences: ["competidor", "mentor_tecnico", "entusiasta"],
    access: "Abre sem conta. Rende mais no computador.",
    open: { label: "Abrir o QuickBrick da FLL", href: "/fll/quickbrick" },
    more: { label: "QuickBrick da OBR", href: "/obr/quickbrick" },
    demo: "quickbrick",
  },
  {
    id: "showlive",
    title: "ShowLive",
    icon: Radio,
    tone: "primary",
    when: "Para mostrar o torneio ao vivo, da seletiva da escola ao amistoso.",
    steps: ["A organização cria o evento, as equipes e as rodadas.", "Os voluntários entram com um código e pontuam pelo celular.", "O ranking se atualiza sozinho no telão."],
    audiences: ["organizador", "mentor_tecnico", "professor"],
    access: "O público acompanha sem conta. Organizar pede conta.",
    open: { label: "Conhecer o ShowLive", href: "/showlive" },
    demo: "telao",
  },
  {
    id: "engrena",
    title: "Engrena",
    icon: NotebookPen,
    tone: "accent",
    when: "Para a equipe parar de perder ideia, tarefa e data em conversas diferentes.",
    steps: ["Escreva a ideia em uma página, com texto, imagem e tabela.", "Transforme o próximo passo em tarefa, com responsável e prazo.", "Coloque o treino no calendário e ligue tudo à mesma página."],
    audiences: ["competidor", "mentor_tecnico", "professor", "organizador", "entusiasta"],
    capability: "engrena",
    access: "Pede conta. Cada pessoa tem um espaço próprio e o da equipe.",
    open: { label: "Conhecer o Engrena", href: "/engrena" },
    more: { label: "Abrir minha bancada", href: "/dashboard/engrena" },
  },
];

/** O recurso serve para esta pessoa? O acesso da conta vence a lista daqui. */
export function resourceFits(r: Resource, who: AudienceId): boolean {
  if (!r.audiences.includes(who)) return false;
  return who === "aluno" || !r.capability || personasWith(r.capability).includes(who);
}
