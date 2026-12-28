import { useEffect, useRef } from "react";
import { plain } from "../lib/game";

type Keys = { letter: (c: string) => void; erase: () => void; enter: () => void; move: (step: number) => void };

/** Teclado físico: letras, Enter, Backspace, setas e espaço para pular uma casa. */
export function usePhysicalKeyboard(enabled: boolean, keys: Keys) {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !(e.target instanceof HTMLElement)) return;
      if (e.target.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      const { letter, erase, enter, move } = latest.current;
      const c = plain(e.key);
      if (/^[a-z]$/.test(c)) {
        // Quem escolheu um modo e começou a digitar já saiu do botão: Enter passa a valer para a palavra.
        if (e.target.closest("button, a")) e.target.blur();
        return letter(c);
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        return erase();
      }
      // Em um botão ou aba focada, estas teclas são do próprio controle.
      if (e.target.closest("button, a, [role=tab]")) return;
      if (e.key === "Enter") enter();
      else if (e.key === "ArrowLeft") move(-1);
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === " ") {
        e.preventDefault();
        move(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
