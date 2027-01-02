import { describe, expect, it } from "vitest";
import {
  DASHBOARD_TOUR_VERSION,
  NEW_ACCOUNT_WINDOW_DAYS,
  buildTourSteps,
  resolveTourMode,
  type TourMode,
} from "@/features/stagebook/shell/tour/tour-model";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";
import { handTools, navGroups, type NavContext } from "@/features/stagebook/shell/nav-model";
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
      for (const t of ["menu-button", "space", "mode", "tools", "search", "alerts", "footer", "home", "thread", "organize"]) {
        expect(targets).toContain(t);
      }
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    }
  });

  it("passo da home só em /dashboard", () => {
    const steps = buildTourSteps({ mode: "welcome", context: ctx(), onHome: false });
    for (const t of ["home", "thread", "organize"]) expect(steps.some((s) => s.target === t)).toBe(false);
  });

  it("boas-vindas usa o primeiro nome e escapa HTML", () => {
    const [intro] = buildTourSteps({ mode: "welcome", context: ctx(), userName: "<b>Ana</b> Souza", onHome: true });
    expect(intro.title).toBe("Boas-vindas ao RoboStage, &lt;b&gt;Ana&lt;/b&gt;!");
    expect(intro.title).not.toContain("<b>");
  });

  it("novidades explica que nada sumiu", () => {
    const [intro] = buildTourSteps({ mode: "novidades", context: ctx(), onHome: true });
    expect(intro.title).toBe("O painel virou uma bancada");
    expect(intro.description).toMatch(/Nenhuma página foi removida/);
  });

  it("é curto e fala do perfil", () => {
    for (const persona of PERSONA_TYPES) {
      const steps = buildTourSteps({ mode: "novidades", context: ctx({ persona }), onHome: true });
      expect(steps.length).toBeLessThanOrEqual(12);
      expect(steps.find((s) => s.id === "thread")!.description.length).toBeGreaterThan(30);
    }
    const competidor = buildTourSteps({ mode: "welcome", context: ctx({ persona: "competidor" }), onHome: true });
    expect(competidor.find((s) => s.id === "mode")!.description).toMatch(/<strong>Competidor<\/strong>/);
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

  it("toda ferramenta tem uma frase, em qualquer conta", () => {
    for (const c of contexts) {
      for (const group of navGroups(c)) {
        for (const item of group.items) {
          expect(describeTool(item), `${c.persona ?? "padrão"} › ${group.label} › ${item.label}`).toBeTruthy();
        }
      }
    }
  });

  it("o passo das ferramentas lista as que estão à mão", () => {
    for (const c of contexts) {
      const step = buildTourSteps({ mode: "welcome", context: c, onHome: true }).find((s) => s.id === "tools")!;
      expect(step.fallbackCentered).toBe(true);
      for (const item of handTools(c)) expect(step.description).toContain(`<strong>${item.label}</strong>`);
    }
  });
});
