import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  findActiveNav,
  handTools,
  matchScore,
  navGroups,
  visibleMoreLinks,
  type NavContext,
} from "@/features/stagebook/shell/nav-model";
import { accountCapabilities, canOpenHref } from "@/features/account/lib/capabilities";
import { MAX_HOOKS, extraFunctions, resolveBench } from "@/features/bench/lib/profile";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";
import { iconIdFromName, inlineEmojiOf } from "@/features/stagebook/lib/doc-icon";
import { resolveDocIcon } from "@/features/stagebook/editor/doc-icon";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";

const q = (s = "") => new URLSearchParams(s);

describe("nav-model: página ativa", () => {
  it("raízes só acendem nelas mesmas", () => {
    expect(findActiveNav("/dashboard", q(), null)?.item.label).toBe("Bancada");
    expect(findActiveNav("/dashboard/ferramentas", q(), null)?.item.label).toBe("Todas as ferramentas");
    expect(findActiveNav("/dashboard/engrena/acervo", q(), null)?.item.label).toBe("Acervo");
  });

  it("subpáginas acendem o item da lista e mostram o grupo", () => {
    const a = findActiveNav("/dashboard/kanban/123", q(), null);
    expect(a?.item.label).toBe("Kanban");
    expect(a?.group?.label).toBe("Planejar");
  });

  it("pastas pertencem a Documentos", () => {
    expect(findActiveNav("/dashboard/folders/abc", q(), null)?.item.label).toBe("Documentos");
  });

  it("Legado acende sozinho, sem acender a Equipe", () => {
    expect(findActiveNav("/dashboard/team/t1", q("tab=legado"), "t1")?.item.label).toBe("Legado");
    expect(findActiveNav("/dashboard/team/t1", q("tab=feed"), "t1")?.item.label).toBe("Equipe");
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

  it("Anatix acende sozinho, sem acender o LabTest", () => {
    expect(findActiveNav("/dashboard/labtest/anatix/x", q(), null)?.item.label).toBe("Anatix");
    expect(findActiveNav("/dashboard/labtest/x", q(), null)?.item.label).toBe("LabTest");
  });
});

describe("nav-model: ferramentas", () => {
  const hrefs = (ctx: NavContext | string | null) => navGroups(ctx).flatMap((g) => g.items.map((i) => i.href));
  const SHOWLIVE = "https://showlive.example";
  const ctx = (persona: NavContext["persona"], extra: Partial<NavContext> = {}): NavContext => ({
    activeTeamId: "t1",
    persona,
    competition: { key: "fll", label: "FLL" },
    showliveUrl: SHOWLIVE,
    ...extra,
  });

  it("os grupos são os mesmos em qualquer conta", () => {
    const ids = (c: NavContext) => navGroups(c).map((g) => g.id);
    expect(ids(ctx(null))).toEqual(["testar", "planejar", "registrar", "entender", "ensino", "equipe", "eventos"]);
    for (const persona of PERSONA_TYPES) expect(ids(ctx(persona)), persona).toEqual(ids(ctx(null)));
  });

  it("tudo o que a conta pode usar está na lista, e só isso", () => {
    const all = hrefs("t1");
    for (const persona of PERSONA_TYPES) {
      const mine = hrefs(ctx(persona));
      const caps = accountCapabilities(persona);
      for (const href of all) {
        if (canOpenHref(caps, href)) expect(mine, `${persona}: ${href}`).toContain(href);
        else expect(mine, `${persona}: ${href}`).not.toContain(href);
      }
      expect(new Set(mine).size, persona).toBe(mine.length);
    }
  });

  it("a barra traz poucas ferramentas, todas da conta", () => {
    for (const persona of PERSONA_TYPES) {
      const caps = accountCapabilities(persona);
      const ids = extraFunctions(persona, caps).map((f) => f.id);
      for (const functions of [[], ...ids.map((id) => [id]), ids]) {
        const c = ctx(persona, { hooks: resolveBench(persona, { functions }, caps).hooks });
        const tools = handTools(c).map((i) => i.href);
        expect(tools.length, `${persona} ${functions}`).toBeLessThanOrEqual(MAX_HOOKS);
        expect(tools.length, `${persona} ${functions}`).toBeGreaterThan(2);
        for (const h of tools) expect(hrefs(c)).toContain(h);
      }
    }
  });

  it("vale o que a pessoa pendurou, na ordem dela", () => {
    expect(handTools(ctx("competidor", { hooks: ["ciclos", "labtest"] })).map((i) => i.label)).toEqual(["Ciclos", "LabTest"]);
    expect(handTools(ctx("competidor", { hooks: [] }))).toEqual([]);
    expect(handTools(ctx("professor", { hooks: ["labtest", "provas"] })).map((i) => i.label)).toEqual(["Provas"]);
  });

  it("organizar: ShowLive e a arena da competição à mão", () => {
    const tools = handTools(ctx("organizador"));
    expect(tools[0]).toMatchObject({ label: "ShowLive", href: SHOWLIVE, external: true });
    expect(tools.map((i) => i.href)).toEqual(expect.arrayContaining(["/fll/score", "/fll/timers", "/fll/rubric"]));
    expect(handTools(ctx("organizador", { competition: null, showliveUrl: null })).some((i) => /score|showlive/.test(i.href))).toBe(false);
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
