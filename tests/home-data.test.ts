import { describe, expect, it } from "vitest";
import { LEAGUE_ENTRIES, LEAGUES, MOMENTS, MOVEMENTS, toolHref } from "@/features/home/lib/home-data";
import { SITE_PAGES, isKnownCompetitionPath } from "@/features/leagues/shared/lib/routes";

const exists = (href: string) =>
  (SITE_PAGES as readonly string[]).includes(href) || isKnownCompetitionPath(href);

describe("home: todo link leva a uma página", () => {
  it("atalhos das ligas", () => {
    for (const l of LEAGUES) {
      for (const s of LEAGUE_ENTRIES[l].shortcuts) expect(exists(s.href), s.href).toBe(true);
      for (const m of LEAGUE_ENTRIES[l].more) expect(exists(m.href), m.href).toBe(true);
    }
  });
  it("ferramentas, em cada liga em que aparecem", () => {
    for (const m of MOMENTS)
      for (const t of m.tools)
        for (const l of t.leagues) expect(exists(toolHref(t, l)), `${t.id}/${l}`).toBe(true);
  });
  it("movimentos", () => {
    for (const m of MOVEMENTS) expect(exists(m.href), m.href).toBe(true);
  });
});
