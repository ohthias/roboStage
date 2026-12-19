import { describe, expect, it } from "vitest";
import { ESM_ANCHORS, MANIFESTO, MANIFESTO_READING, RITUALS, STAGE_BY_ID, esmSectionNumber } from "@/features/institutional/lib/every-stage-matters";
import { SITE_PAGES, isKnownCompetitionPath } from "@/features/leagues/shared/lib/routes";

const exists = (href: string) =>
  /^https?:\/\//.test(href) || (SITE_PAGES as readonly string[]).includes(href) || isKnownCompetitionPath(href);

describe("Every Stage Matters: como usar", () => {
  it("lê cada frase do manifesto", () => {
    expect(MANIFESTO_READING).toHaveLength(MANIFESTO.length);
  });
  it("cada ritual tem versão no papel e no RoboStage, com links válidos", () => {
    for (const r of RITUALS) {
      expect(r.offline.steps.length, r.id).toBeGreaterThan(0);
      expect(r.platform.steps.length, r.id).toBeGreaterThan(0);
      for (const s of r.stages) expect(STAGE_BY_ID[s], `${r.id}/${s}`).toBeTruthy();
      for (const t of r.platform.tools) expect(exists(t.href), `${r.id} → ${t.href}`).toBe(true);
    }
  });
  it("numera as seções pela ordem das âncoras", () => {
    expect(esmSectionNumber("manifesto")).toBe("02");
    expect(esmSectionNumber(ESM_ANCHORS[ESM_ANCHORS.length - 1].id)).toBe(String(ESM_ANCHORS.length + 1).padStart(2, "0"));
  });
});
