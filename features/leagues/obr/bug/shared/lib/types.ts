/** Tipos compartilhados pelas jornadas .BUG. */

/** Capítulo do índice: `id` é a âncora estável. */
export type BugChapter = { id: string; n: string; label: string; depth?: 1 | 2 };

/** Desafio da checklist de progresso. */
export type ProgressItem = { id: string; level: string; title: string; criterion: string; href?: string };
