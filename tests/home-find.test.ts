import { describe, expect, it } from "vitest";
import { find } from "@/features/home/lib/find";

const first = (q: string) => find(q)[0]?.label;

describe("busca da home", () => {
  it("acha pelo jeito que as pessoas digitam", () => {
    expect(first("rubrica fll")).toBe("Rubricas FLL");
    expect(first("calculadora fll bioglow")).toBe("Pontuar BIOGLOW");
    expect(first("cronômetro ftc")).toBe("Cronômetro FTC");
  });
  it("sem acerto completo, mostra o mais perto", () => {
    expect(find("livro de regras fll bioglow").some((i) => i.hint && /regras/i.test(i.label + i.hint))).toBe(true);
  });
  it("não inventa resultado", () => {
    expect(find("xyz")).toEqual([]);
    expect(find("")).toEqual([]);
  });
});
