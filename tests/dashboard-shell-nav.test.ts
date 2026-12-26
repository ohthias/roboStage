import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  findActiveNav,
  isShortcutActive,
  matchScore,
  NAVBAR_SHORTCUTS,
  navbarShortcuts,
  navGroups,
  visibleMoreLinks,
  type NavContext,
} from "@/features/stagebook/shell/nav-model";
import { accountCapabilities, canOpenHref } from "@/features/account/lib/capabilities";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";
import { iconIdFromName, inlineEmojiOf } from "@/features/stagebook/lib/doc-icon";
import { resolveDocIcon } from "@/features/stagebook/editor/doc-icon";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";

const q = (s = "") => new URLSearchParams(s);

describe("nav-model: página ativa", () => {
  it("raízes só acendem nelas mesmas", () => {
    expect(findActiveNav("/dashboard", q(), null)?.item.label).toBe("Início");
    expect(findActiveNav("/dashboard/engrena", q(), null)?.item.label).toBe("Bancada");
    expect(findActiveNav("/dashboard/engrena/acervo", q(), null)?.item.label).toBe("Acervo");
  });

  it("subpáginas acendem o item da lista e mostram o grupo", () => {
    const a = findActiveNav("/dashboard/kanban/123", q(), null);
    expect(a?.item.label).toBe("Kanban");
    expect(a?.group?.label).toBe("Planejamento");
  });

  it("pastas pertencem a Documentos", () => {
    expect(findActiveNav("/dashboard/folders/abc", q(), null)?.item.label).toBe("Documentos");
  });

  it("Legado acende sozinho, sem acender a Visão geral da equipe", () => {
    expect(findActiveNav("/dashboard/team/t1", q("tab=legado"), "t1")?.item.label).toBe("Legado");
    expect(findActiveNav("/dashboard/team/t1", q("tab=feed"), "t1")?.item.label).toBe("Visão geral");
  });

  it("rodapé e Mais também contam", () => {
    expect(findActiveNav("/dashboard/settings", q(), null)?.item.label).toBe("Configurações");
    expect(findActiveNav("/dashboard/leagues", q(), null)?.item.label).toBe("Ligas e competições");
    expect(visibleMoreLinks(null).map((item) => item.label)).not.toContain("Moderação");
    expect(visibleMoreLinks({ activeTeamId: null, canModerate: true }).map((item) => item.label)).toContain("Moderação");
    expect(findActiveNav("/dashboard/moderacao", q(), { activeTeamId: null })?.item.label).not.toBe("Moderação");
    expect(findActiveNav("/dashboard/moderacao", q(), { activeTeamId: null, canModerate: true })?.item.label).toBe("Moderação");
  });

  it("query exigida precisa bater", () => {
    expect(matchScore("/dashboard/team/x?tab=legado", "/dashboard/team/x", q())).toBe(0);
    expect(matchScore("/", "/dashboard", q(), true)).toBe(0);
  });

  it("atalhos da navbar acendem na própria rota", () => {
    const pastas = NAVBAR_SHORTCUTS.find((s) => s.label === "Pastas")!;
    expect(isShortcutActive(pastas, "/dashboard/folders/abc")).toBe(true);
    expect(isShortcutActive(pastas, "/dashboard/documents")).toBe(false);
  });
});

describe("nav-model: barra por tipo de conta", () => {
  const hrefs = (ctx: NavContext | string | null) => navGroups(ctx).flatMap((g) => g.items.map((i) => i.href));
  const SHOWLIVE = "https://showlive.example";
  const ctx = (persona: NavContext["persona"], extra: Partial<NavContext> = {}): NavContext => ({
    activeTeamId: "t1",
    persona,
    competition: { key: "fll", label: "FLL" },
    showliveUrl: SHOWLIVE,
    ...extra,
  });

  it("sem persona, a barra é a padrão (mesmos grupos de antes)", () => {
    expect(navGroups("t1").map((g) => g.id)).toEqual(["engrena", "planejamento", "conhecimento", "equipe", "ferramentas"]);
    expect(navGroups({ activeTeamId: "t1" })).toEqual(navGroups("t1"));
    expect(navbarShortcuts(null)).toBe(NAVBAR_SHORTCUTS);
  });

  it("tudo o que a conta pode usar está no menu, e só isso", () => {
    const all = hrefs("t1");
    for (const persona of PERSONA_TYPES) {
      const mine = hrefs(ctx(persona));
      const caps = accountCapabilities(persona);
      for (const href of all) {
        if (canOpenHref(caps, href)) expect(mine, `${persona}: ${href}`).toContain(href);
        else expect(mine, `${persona}: ${href}`).not.toContain(href);
      }
      // Sem item repetido dentro da barra.
      const internal = mine.filter((h) => h.startsWith("/dashboard"));
      expect(new Set(internal).size, persona).toBe(internal.length);
    }
  });

  it("cada persona começa pelo que mais usa", () => {
    expect(navGroups(ctx("competidor"))[0].label).toBe("Meu dia");
    expect(navGroups(ctx("mentor_tecnico"))[0].label).toBe("Equipe");
    expect(navGroups(ctx("organizador"))[0].label).toBe("Eventos");
    expect(navGroups(ctx("entusiasta"))[0].label).toBe("Explorar");
  });

  it("o que não é prioridade fica em Mais recursos, recolhido", () => {
    const mais = navGroups(ctx("organizador")).find((g) => g.id === "mais");
    expect(mais?.defaultClosed).toBe(true);
    expect(mais?.items.map((i) => i.label)).toContain("LabTest");
    // O mentor vê tudo nos próprios grupos.
    expect(navGroups(ctx("mentor_tecnico")).some((g) => g.id === "mais")).toBe(false);
  });

  it("organizador: ShowLive e arena da competição no grupo Eventos", () => {
    const eventos = navGroups(ctx("organizador"))[0];
    expect(eventos.items[0]).toMatchObject({ label: "ShowLive", href: SHOWLIVE, external: true });
    expect(eventos.items.map((i) => i.href)).toEqual(expect.arrayContaining(["/fll/score", "/fll/timers", "/fll/rubric"]));
    // Sem competição, leva à escolha das ligas.
    const semLiga = navGroups(ctx("organizador", { competition: null }))[0];
    expect(semLiga.items.map((i) => i.href)).toContain("/dashboard/leagues");
    expect(navbarShortcuts(ctx("organizador")).map((i) => i.label)).toEqual(["ShowLive", "Calendário", "Pontuador"]);
  });

  it("entusiasta: explorar a liga e grupo Equipe só com equipe ativa", () => {
    const explorar = navGroups(ctx("entusiasta"))[0];
    expect(explorar.items.map((i) => i.href)).toEqual(["/dashboard/leagues", "/fll", "/fll/score", "/news"]);
    expect(navGroups(ctx("entusiasta")).some((g) => g.id === "equipe")).toBe(true);
    expect(navGroups(ctx("entusiasta", { activeTeamId: null })).some((g) => g.id === "equipe")).toBe(false);
  });

  it("página ativa e caminho seguem os grupos da persona", () => {
    const a = findActiveNav("/dashboard/kanban/123", q(), ctx("competidor"));
    expect(a?.item.label).toBe("Kanban");
    expect(a?.group?.label).toBe("Equipe");
    expect(findActiveNav("/dashboard/leagues", q(), ctx("entusiasta"))?.group?.label).toBe("Explorar");
    expect(findActiveNav("/dashboard/labtest/x", q(), ctx("organizador"))?.group?.label).toBe("Mais recursos");
  });

  it("atalhos da navbar por persona", () => {
    expect(navbarShortcuts(ctx("competidor")).map((i) => i.label)).toEqual(["Minhas tarefas", "Calendário", "Diário de bordo"]);
    expect(navbarShortcuts(ctx("mentor_tecnico")).map((i) => i.label)).toEqual(["Calendário", "Kanban", "Tags e metas"]);
    expect(navbarShortcuts(ctx("entusiasta")).map((i) => i.label)).toEqual(["Ligas e competições", "Calendário", "Pastas"]);
    const showlive = navbarShortcuts(ctx("organizador"))[0];
    expect(isShortcutActive(showlive, "/dashboard")).toBe(false);
  });
});

describe("ícones guardados como texto", () => {
  it("converte nomes do Lucide para o id do catálogo", () => {
    expect(iconIdFromName("LayoutDashboard")).toBe("layout-dashboard");
    expect(iconIdFromName("CheckCircle2")).toBe("check-circle-2");
    expect(iconIdFromName("briefcase")).toBe("briefcase");
  });

  it("nome de ícone de quadro vira ícone, não emoji", () => {
    expect(resolveDocIcon("Briefcase")).toMatchObject({ kind: "icon", value: "briefcase" });
    expect(resolveDocIcon("FolderKanban")).toMatchObject({ kind: "icon", value: "folder-kanban" });
    expect(resolveDocIcon("CalendarDays")).toMatchObject({ kind: "icon", value: "calendar-days" });
  });

  it("texto que não é emoji nem ícone não é desenhado", () => {
    expect(resolveDocIcon("NaoExiste")).toBeNull();
    expect(resolveDocIcon("ico:nao-existe")).toBeNull();
    expect(resolveDocIcon("🚀")).toMatchObject({ kind: "emoji", value: "🚀" });
  });

  it("só emoji entra no título", () => {
    expect(inlineEmojiOf("🚀")).toBe("🚀");
    expect(inlineEmojiOf("ico:rocket;s=none")).toBeNull();
    expect(inlineEmojiOf("Briefcase")).toBeNull();
  });

  it("ResourceIcon desenha o ícone e nunca o nome cru", () => {
    const html = renderToStaticMarkup(createElement(ResourceIcon, { kind: "board", emoji: "Briefcase" }));
    expect(html).toContain("<svg");
    expect(html).not.toContain("Briefcase");
    const doc = renderToStaticMarkup(createElement(ResourceIcon, { kind: "document", emoji: "ico:rocket;c=red;s=none" }));
    expect(doc).not.toContain("ico:");
    const junk = renderToStaticMarkup(createElement(ResourceIcon, { kind: "board", emoji: "Qualquer" }));
    expect(junk).toContain("<svg");
    expect(junk).not.toContain("Qualquer");
  });
});
