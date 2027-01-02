import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
    for (const label of ["Bancada", "À mão", "Documentos", "LabTest", "Todas as ferramentas"]) expect(nav).toContain(label);
    expect(nav).toContain('aria-current="page"');
  });
});
