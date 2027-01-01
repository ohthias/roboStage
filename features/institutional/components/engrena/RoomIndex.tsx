import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight } from "lucide-react";

/** Ambientes: o apelido e o nome funcional, que continua na navegação. */
const ROOMS: {
  name: string;
  verb: string;
  fn: string;
  text: string;
  href: string;
}[] = [
  { name: "Bancada", verb: "Comece", fn: "Visão geral", text: "O ponto de partida do trabalho, com atalhos para tudo o que a equipe usa.", href: "/dashboard" },
  { name: "Traços", verb: "Registre", fn: "Documentos", text: "Páginas, subpáginas e blocos para ideias, reuniões, pesquisas e decisões ganharem forma.", href: "/dashboard/documents" },
  { name: "ThinkLab", verb: "Imagine", fn: "Quadros visuais", text: "Ishikawa, 5W2H e mapa de empatia: experimentação criativa antes da solução.", href: "/dashboard/thinklab" },
  { name: "Fluxo", verb: "Execute", fn: "Kanban", text: "Cartões com responsáveis, prioridades, prazos e regras por coluna.", href: "/dashboard/kanban" },
  { name: "Ritmo", verb: "Planeje", fn: "Calendário", text: "Treinos, reuniões e competições da temporada, com páginas anexadas.", href: "/dashboard/calendar" },
  { name: "Marcos", verb: "Evolua", fn: "Tags e marcos", text: "Objetivos que reúnem documentos e cartões e mostram o quanto o projeto andou.", href: "/dashboard/settings?tab=tags" },
  { name: "Trama", verb: "Conecte", fn: "Vínculos", text: "Menções de página, blocos sincronizados e cartões ligados a documentos e eventos.", href: "#da-ideia-ao-teste" },
  { name: "Rastro", verb: "Relembre", fn: "Diário e histórico", text: "O diário da equipe e as versões das páginas: a memória do que foi feito.", href: "/dashboard/diario" },
  { name: "Sintonia", verb: "Colabore", fn: "Equipe", text: "Membros, papéis e o espaço compartilhado, todos no mesmo ritmo.", href: "/dashboard/team" },
];


export function RoomIndex() {
  return (
    <ul className="grid border-t-2 border-current md:grid-cols-2 md:gap-x-16">
      {ROOMS.map((r) => (
        <li key={r.name} className="border-b border-white/30">
          <Link href={r.href} className="group grid min-h-28 grid-cols-[1fr_auto] items-center gap-x-6 py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <span>
              <span className="flex flex-wrap items-baseline gap-x-3">
                <strong className="stage-display text-3xl underline-offset-4 group-hover:underline">{r.name}</strong>
                <span className="text-white/85">{r.fn}</span>
              </span>
              <span className="mt-1.5 block max-w-md leading-7 text-white/85">{r.text}</span>
            </span>
            <ArrowRight size={22} aria-hidden className="transition-transform group-hover:translate-x-1" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
