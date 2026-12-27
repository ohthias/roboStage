/**
 * Regras da demonstração de publicar uma aula. Espelham o produto
 * (features/ensino/actions/lessons.ts): publicar guarda uma foto, publicar
 * mudanças mantém o link, tirar do ar apaga os dois e o próximo link é outro.
 */
export type DemoLesson = { title: string; challenge: string };
export type DemoState = {
  draft: DemoLesson;
  live: (DemoLesson & { code: string; version: number }) | null;
  /** Quantos links já foram criados. */
  links: number;
  version: number;
  takenDown: boolean;
  /** Já publicou uma mudança depois da primeira vez. */
  republished: boolean;
  touched: boolean;
};
export type DemoAction = { type: "title" | "challenge"; value: string } | { type: "publish" } | { type: "unpublish" };

export const INITIAL_DEMO: DemoState = {
  draft: { title: "Seguir a linha", challenge: "iniciante" },
  live: null,
  links: 0,
  version: 0,
  takenDown: false,
  republished: false,
  touched: false,
};

const CODES = ["q7Xk2m", "Rv93bT", "h4Lw8c", "Zn6pYd"];

export function demoReducer(s: DemoState, a: DemoAction): DemoState {
  switch (a.type) {
    case "title":
    case "challenge":
      return { ...s, touched: true, draft: { ...s.draft, [a.type]: a.value } };
    case "publish": {
      const version = s.version + 1;
      const code = s.live?.code ?? CODES[s.links % CODES.length];
      return { ...s, version, links: s.live ? s.links : s.links + 1, live: { ...s.draft, code, version }, takenDown: false, republished: s.republished || !!s.live };
    }
    case "unpublish":
      return { ...s, live: null, takenDown: true, republished: false };
  }
}

export function demoStatus({ draft, live }: DemoState): "rascunho" | "publicada" | "mudancas" {
  if (!live) return "rascunho";
  return live.title === draft.title && live.challenge === draft.challenge ? "publicada" : "mudancas";
}

export const LESSON_STEPS = [
  { title: "Escreva", text: "Mude o título ou o desafio. É um rascunho: a turma não vê." },
  { title: "Publique", text: "A aula ganha um link, já copiado para você." },
  { title: "Envie o link", text: "A turma abre no celular, sem conta." },
  { title: "Ajuste quando quiser", text: "Edite de novo: a página da turma não muda sozinha." },
  { title: "Publique as mudanças", text: "O link continua o mesmo." },
] as const;

/** Em que passo a pessoa está, pelo que ela já fez. */
export function demoStep(s: DemoState): number {
  if (!s.live) return s.touched ? 1 : 0;
  if (demoStatus(s) === "mudancas") return 4;
  return s.republished ? 5 : 2;
}
