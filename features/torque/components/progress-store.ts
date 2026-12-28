import { STORAGE_KEY, readProgress, type Progress } from "../lib/progress";

export function loadProgress(): Progress {
  try {
    return readProgress(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return readProgress(null);
  }
}

/** Lê de novo antes de gravar: outra aba pode ter jogado outro modo. */
export function updateProgress(change: (p: Progress) => Progress): Progress {
  const next = change(loadProgress());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sem armazenamento, o jogo segue, mas não fica guardado
  }
  return next;
}
