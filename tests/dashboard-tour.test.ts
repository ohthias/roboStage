import { describe, expect, it } from "vitest";
import {
  DASHBOARD_TOUR_VERSION,
  NEW_ACCOUNT_WINDOW_DAYS,
  buildTourSteps,
  resolveTourMode,
  type TourMode,
} from "@/features/stagebook/shell/tour/tour-model";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";
import { navGroups, type NavContext } from "@/features/stagebook/shell/nav-model";
import { describeTool } from "@/features/stagebook/shell/tour/tool-descriptions";

const NOW = new Date("2026-12-19T20:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 24 * 60 * 60 * 1000);
const ctx = (over: Partial<NavContext> = {}): NavContext => ({
  activeTeamId: null,
  persona: null,
  competition: null,
  showliveUrl: null,
  ...over,
});

describe("tour do painel: quando abre", () => {
  it("quem já viu esta versão não vê de novo", () => {
    expect(
      resolveTourMode({ seenVersion: DASHBOARD_TOUR_VERSION, onboardingCompletedAt: daysAgo(0), now: NOW }),
    ).toBeNull();
  });

  it("conta nova (onboarding recente, nunca viu) → boas-vindas", () => {
    expect(resolveTourMode({ seenVersion: null, onboardingCompletedAt: daysAgo(0), now: NOW })).toBe("welcome");
    expect(
      resolveTourMode({ seenVersion: null, onboardingCompletedAt: daysAgo(NEW_ACCOUNT_WINDOW_DAYS), now: NOW }),
    ).toBe("welcome");
    // Data serializada como texto também vale.
    expect(
      resolveTourMode({ seenVersion: null, onboardingCompletedAt: daysAgo(1).toISOString(), now: NOW }),
    ).toBe("welcome");
  });

  it("quem já usava e entra no painel novo → novidades", () => {
    expect(
      resolveTourMode({ seenVersion: null, onboardingCompletedAt: daysAgo(NEW_ACCOUNT_WINDOW_DAYS + 1), now: NOW }),
    ).toBe("novidades");
    expect(resolveTourMode({ seenVersion: null, onboardingCompletedAt: null, now: NOW })).toBe("novidades");
  });

  it("versão antiga do tour → novidades, mesmo com onboarding recente", () => {
    expect(
      resolveTourMode({ seenVersion: "2026.10-antigo", onboardingCompletedAt: daysAgo(0), now: NOW }),
    ).toBe("novidades");
  });
});

describe("tour do painel: passos", () => {
  const modes: TourMode[] = ["welcome", "novidades", "replay"];

  it("abre e fecha sem alvo e cobre as partes do shell", () => {
    for (const mode of modes) {
      const steps = buildTourSteps({ mode, context: ctx(), onHome: true });
      expect(steps[0]).toMatchObject({ id: "intro", target: null });
      expect(steps.at(-1)).toMatchObject({ id: "done", target: null });
      const targets = steps.map((s) => s.target);
      for (const t of ["menu-button", "space", "nav", "breadcrumb", "search", "shortcuts", "alerts", "account", "footer", "home"]) {
        expect(targets).toContain(t);
      }
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    }
  });

  it("passo da home só em /dashboard", () => {
    const steps = buildTourSteps({ mode: "welcome", context: ctx(), onHome: false });
    expect(steps.some((s) => s.target === "home")).toBe(false);
  });

  it("boas-vindas usa o primeiro nome e escapa HTML", () => {
    const [intro] = buildTourSteps({ mode: "welcome", context: ctx(), userName: "<b>Ana</b> Souza", onHome: true });
    expect(intro.title).toBe("Boas-vindas ao RoboStage, &lt;b&gt;Ana&lt;/b&gt;!");
    expect(intro.title).not.toContain("<b>");
  });

  it("novidades explica que nada sumiu", () => {
    const [intro] = buildTourSteps({ mode: "novidades", context: ctx(), onHome: true });
    expect(intro.title).toBe("O painel mudou");
    expect(intro.description).toMatch(/Nenhuma página foi removida/);
  });

  it("menu, atalhos e home falam da persona", () => {
    for (const persona of PERSONA_TYPES) {
      const steps = buildTourSteps({ mode: "novidades", context: ctx({ persona }), onHome: true });
      const nav = steps.find((s) => s.id === "nav")!;
      const home = steps.find((s) => s.id === "home")!;
      expect(nav.description).toMatch(/organizado para/);
      expect(home.description.length).toBeGreaterThan(30);
    }
    const competidor = buildTourSteps({ mode: "welcome", context: ctx({ persona: "competidor" }), onHome: true });
    expect(competidor.find((s) => s.id === "shortcuts")!.description).toMatch(/Calendário/);
    expect(competidor.find((s) => s.id === "nav")!.description).toMatch(/Mais recursos/);

    // Mentor não tem "Mais recursos".
    const mentor = buildTourSteps({ mode: "welcome", context: ctx({ persona: "mentor_tecnico" }), onHome: true });
    expect(mentor.find((s) => s.id === "nav")!.description).not.toMatch(/Mais recursos/);
  });
});

describe("tour do painel: ferramentas", () => {
  const contexts: NavContext[] = [
    ctx(),
    ...PERSONA_TYPES.flatMap((persona) => [
      ctx({ persona }),
      ctx({
        persona,
        activeTeamId: "team-1",
        competition: { key: "fll", label: "FLL" },
        showliveUrl: "https://showlive.example",
      }),
      ctx({ persona, competition: { key: "obr", label: "OBR" } }),
      ctx({ persona, competition: { key: "ftc", label: "FTC" } }),
    ]),
  ];

  it("toda ferramenta da barra tem uma frase, em qualquer conta", () => {
    for (const c of contexts) {
      for (const group of navGroups(c)) {
        for (const item of group.items) {
          expect(describeTool(item), `${c.persona ?? "padrão"} › ${group.label} › ${item.label}`).toBeTruthy();
        }
      }
    }
  });

  it("um passo por grupo, logo depois do menu, listando cada ferramenta", () => {
    for (const c of contexts) {
      const steps = buildTourSteps({ mode: "welcome", context: c, onHome: true });
      const groups = navGroups(c);
      const navIndex = steps.findIndex((s) => s.id === "nav");
      const toolSteps = steps.slice(navIndex + 1, navIndex + 1 + groups.length);
      expect(toolSteps.map((s) => s.target)).toEqual(groups.map((g) => `group:${g.id}`));
      toolSteps.forEach((step, i) => {
        expect(step.fallbackCentered).toBe(true);
        for (const item of groups[i].items) expect(step.description).toContain(item.label);
      });
    }
  });

  it("competidor vê LabTest explicado no grupo Treino", () => {
    const steps = buildTourSteps({ mode: "welcome", context: ctx({ persona: "competidor" }), onHome: true });
    const treino = steps.find((s) => s.id === "tools-treino")!;
    expect(treino.title).toBe("Treino");
    expect(treino.description).toMatch(/<strong>LabTest<\/strong> · testes do robô/);
    expect(steps.find((s) => s.id === "tools-mais")!.description).toMatch(/recolhido/);
  });
});
