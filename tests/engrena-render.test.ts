import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BancadaGrid } from "@/features/engrena/overview/components/bancada-view";
import { DEFAULT_LAYOUT, visibleWidgets } from "@/features/engrena/overview/lib/widgets";
import type { BancadaData } from "@/features/engrena/overview/lib/bancada.server";
import { TramaList } from "@/features/engrena/connections/components/trama-view";
import { TramaMap } from "@/features/engrena/connections/components/trama-map";
import { ProjectCard } from "@/features/engrena/projects/components/project-card";
import { RastroTimeline } from "@/features/engrena/timeline/components/rastro-timeline";
import { NavLinks } from "@/features/stagebook/shell/components/nav-links";
import type { TramaGraph } from "@/features/engrena/connections/lib/links.server";

// Renderização no servidor das telas do Engrena: pega erros de execução sem navegador.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/dashboard/engrena/trama",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => ({ signOut: async () => {} }) }));
vi.mock("@/components/providers/ToastContext", () => ({ useToast: () => ({ addToast: () => {} }) }));

const now = new Date().toISOString();
const ref = (kind: "document" | "test" | "project", id: string, title: string) => ({
  kind,
  id,
  title,
  icon: null,
  href: `/x/${id}`,
  context: null,
  updatedAt: now,
});

describe("Engrena · renderização", () => {
  it("Bancada com todos os widgets e com dados vazios", () => {
    const full: BancadaData = {
      layout: DEFAULT_LAYOUT,
      visible: visibleWidgets(DEFAULT_LAYOUT),
      continue: [{ ...ref("document", "d1", "Caderno"), visitedAt: now }],
      projects: [],
      tasks: [{ id: "c1", title: "Trocar pneu", dueAt: now, priority: "alta", href: "/k", boardName: "Robô", columnName: "A fazer", overdue: true }],
      agenda: [{ id: "e1", kind: "event", title: "Regional", at: now, allDay: false, href: "/c", context: "Ginásio" }],
      goals: [{ id: "m1", name: "Robô pronto", color: null, dueAt: now, done: 1, total: 3, overdue: false }],
      documents: [{ id: "d1", title: "Caderno", icon: "📒", href: "/d", updatedAt: now }],
      thinklab: [],
      tests: [{ id: "t1", title: "Giro", icon: null, href: "/t", updatedAt: now, context: "3 execuções" }],
      pins: [],
      activity: null,
      indicators: { executions: 4, cardsDone: 2, docsEdited: 1, connections: 3, openProjects: 1 },
      attention: [],
    };
    const html = renderToStaticMarkup(createElement(BancadaGrid, { data: full, team: false }));
    expect(html).toContain("Continue de onde parou");
    expect(html).toContain("Trocar pneu");
    expect(html).toContain("1/3 critérios");
    expect(html).toContain("No espaço pessoal não há feed de equipe");

    const empty = renderToStaticMarkup(createElement(BancadaGrid, { data: { layout: DEFAULT_LAYOUT, visible: [] }, team: true }));
    expect(empty).toContain("Todos os widgets estão ocultos");
  });

  it("Trama em lista e mapa", () => {
    const graph: TramaGraph = {
      nodes: [ref("document", "a", "Hipóteses"), ref("test", "b", "Giro")],
      edges: [{ id: "l1", source: "document:a", target: "test:b", relation: "valida", label: "Valida", createdAt: now, note: null }],
    };
    expect(renderToStaticMarkup(createElement(TramaList, { graph }))).toContain("Valida");
    const map = renderToStaticMarkup(createElement(TramaMap, { graph }));
    expect(map).toContain("Mapa da Trama com 2 recursos e 1 conexões");
    expect(map).toContain("Hipóteses");
  });

  it("cartão de projeto, Rastro e navegação agrupada", () => {
    const card = renderToStaticMarkup(
      createElement(ProjectCard, {
        project: {
          id: "p1",
          name: "Robô 2027",
          description: null,
          icon: "🤖",
          cover: null,
          color: null,
          modality: "fll",
          season: "2026/27",
          status: "ativo",
          objectives: [{ id: "o", text: "x", done: true }],
          updatedAt: now,
          createdAt: now,
          createdBy: "u",
          counts: { test: 2 },
          total: 2,
          members: [],
        },
      }),
    );
    expect(card).toContain("FLL Challenge · 2026/27");

    const rastro = renderToStaticMarkup(
      createElement(RastroTimeline, {
        entries: [{ id: "1", at: now, tool: "labtest", kind: "test", actorId: "u", actorName: "Ana", verb: "registrou uma decisão em", resource: { title: "Giro", href: "/t" }, decision: true }],
      }),
    );
    expect(rastro).toContain("decisão");
    expect(rastro).toContain("Hoje");

    const nav = renderToStaticMarkup(createElement(NavLinks, { activeTeamId: "11111111-1111-1111-1111-111111111111" }));
    for (const label of ["Bancada", "Projetos", "Documentos", "Trama", "Rastro", "Legado", "LabTest"]) expect(nav).toContain(label);
    expect(nav).toContain('aria-current="page"');
  });
});
