import { describe, expect, it } from "vitest";
import { findPersonalData, isCpf, textOf } from "@/features/trust/lib/data-guard";
import { EVIDENCE_LABEL, LIMITS, RULE_TEXT, adminBurst, bulkExport, executionBurst, repeatedDenials, repeatedReopen, scoreOutlier, telemetryIssues } from "@/features/trust/lib/integrity-rules";
import { reportHref } from "@/features/trust/lib/catalog";

const kinds = (text: string) => findPersonalData(text).map((f) => f.kind);

describe("Data Guard", () => {
  it.each([
    ["Fale com ana.souza@gmail.com", ["email"]],
    ["Ligue (11) 98765-4321", ["phone"]],
    ["+55 21 99876-5432", ["phone"]],
    ["fixo: 11 3456-7890", ["phone"]],
    ["WhatsApp: 11987654321", ["phone"]],
    ["CPF 529.982.247-25", ["cpf"]],
    ["RG nº 12.345.678-9", ["rg"]],
    ["CEP 01310-100", ["cep"]],
    ["Moro na Rua das Flores, 123", ["address"]],
    ["Av. Paulista nº 1578", ["address"]],
  ])("acha em “%s”", (text, expected) => expect(kinds(text)).toEqual(expected));

  // Texto normal de equipe: um aviso aqui ensinaria a ignorar todos os outros.
  it.each([
    "Kp 1.2, Ki 0.004, leitura 1023 em 12345678901 ms",
    "Rodada 2026-12-30 às 14:35, 385 pontos, 98,5% de acerto",
    "O robô sai pela rua e vira na praça do tapete",
    "Encoder: 11 98 765 432 1",
    "Missão 04, versão 10.2.3, equipe 12345",
    "Contato: robostage.dev@gmail.com",
    "Motor A 360 graus, motor B -1080 graus",
    "id 550e8400-e29b-41d4-a716-446655440000",
    "resultados 45-50 pontos, faixa 12345-6789",
    "Pontuações: 120, 135, 150, 165, 180, 195",
    "111.111.111-11",
  ])("não acusa “%s”", (text) => expect(findPersonalData(text)).toEqual([]));

  it("mascara, não repete e confere dígito de CPF", () => {
    expect(findPersonalData("ana@x.com.br ANA@x.com.br")).toEqual([{ kind: "email", sample: "an…@x.com.br" }]);
    expect(JSON.stringify(findPersonalData("CPF 529.982.247-25"))).not.toContain("529");
    expect(isCpf("529.982.247-24")).toBe(false);
  });
  it("lê objetos aninhados e não trava com texto enorme", () => {
    expect(textOf({ a: ["x", { b: "y" }], n: 1, z: null })).toBe("x\ny");
    const start = performance.now();
    findPersonalData("rua a b c d e f g ".repeat(30_000), "a@".repeat(100_000), "1".repeat(300_000), "avenida ".repeat(50_000));
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe("regras do Stage Integrity", () => {
  const steady = [100, 105, 95, 100, 110, 100, 105, 95, 100];
  it("melhora real não vira alerta; salto absurdo sim", () => {
    expect(scoreOutlier(130, steady)).toBeNull();
    expect(scoreOutlier(0, steady)).toBeNull();
    expect(scoreOutlier(null, steady)).toBeNull();
    expect(scoreOutlier(400, steady.slice(0, 5))).toBeNull();
    expect(scoreOutlier(400, steady)).toMatchObject({ category: "results", severity: "low", legitChance: "high" });
  });
  it("equipe que evolui aos poucos ou sai do zero não é acusada à toa", () => {
    const growing = [40, 60, 80, 110, 140, 180, 220, 260, 300];
    expect(scoreOutlier(400, growing)).toBeNull();
    expect(scoreOutlier(30, Array(9).fill(0))).toBeNull();
  });
  it("cada limite só dispara quando chega nele", () => {
    const cases = [[executionBurst, LIMITS.burst], [repeatedReopen, LIMITS.reopen], [repeatedDenials, LIMITS.denied], [bulkExport, LIMITS.exportPages]] as const;
    for (const [rule, limit] of cases) {
      expect(rule(limit - 1)).toBeNull();
      expect(rule(limit)).not.toBeNull();
    }
    expect(adminBurst({ roleChanges: 5, deletions: 14 })).toBeNull();
    expect(adminBurst({ roleChanges: 6, deletions: 0 })?.rule).toBe("role_churn");
    expect(adminBurst({ roleChanges: 0, deletions: 15 })?.rule).toBe("mass_deletion");
  });
  it("telemetria: lote repetido conta uma vez e não vira reinício do relógio", () => {
    const frames = Array.from({ length: 60 }, (_, t) => ({ t }));
    expect(telemetryIssues([{ batch: 0, frames }, { batch: 0, frames }])).toBeNull();
    expect(telemetryIssues([0, 0, 0, 0].map((batch) => ({ batch, frames })))?.evidence).toMatchObject({ lotes_repetidos: 3, relogio_voltou: 0 });
  });
  it("toda regra e todo valor têm texto para a pessoa", () => {
    const all = [scoreOutlier(400, steady), executionBurst(99), repeatedReopen(9), repeatedDenials(99), bulkExport(999), adminBurst({ roleChanges: 9, deletions: 0 }), adminBurst({ roleChanges: 0, deletions: 99 }), telemetryIssues([0, 0, 0, 0].map((batch) => ({ batch, frames: Array.from({ length: 60 }, (_, t) => ({ t })) })))];
    for (const a of all) {
      expect(RULE_TEXT[a!.rule]).toBeTruthy();
      for (const key of Object.keys(a!.evidence)) expect(EVIDENCE_LABEL[key], key).toBeTruthy();
    }
  });
  it("link da denúncia escapa o que vier", () => {
    expect(reportHref({})).toBe("/denunciar");
    expect(reportHref({ url: "/a?b=1&c" })).toBe("/denunciar?url=%2Fa%3Fb%3D1%26c");
  });
});
