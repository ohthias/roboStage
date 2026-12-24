/**
 * Faixa de idade declarada no cadastro (LGPD, art. 14, e ECA Digital).
 * Guardamos só a faixa, nunca a data de nascimento: é o mínimo para aplicar as
 * proteções. Sem dependência de servidor.
 */
export const AGE_BANDS = ["under_12", "12_17", "18_plus"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const AGE_BAND_META: Record<AgeBand, { label: string; hint: string }> = {
  under_12: { label: "Menos de 12 anos", hint: "Use o RoboStage com um adulto responsável." },
  "12_17": { label: "12 a 17 anos", hint: "Conte para seus pais, responsáveis ou mentores." },
  "18_plus": { label: "18 anos ou mais", hint: "Mentores, técnicos, ex-competidores…" },
};

export const isAgeBand = (value: unknown): value is AgeBand => AGE_BANDS.some((b) => b === value);

/** Sem resposta conta como menor: na dúvida, vale a proteção maior. */
export const isMinorBand = (band: string | null | undefined) => band !== "18_plus";
