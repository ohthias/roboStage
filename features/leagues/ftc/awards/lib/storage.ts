"use client";

/**
 * Checklists do Award Explorer no localStorage: um registro por prêmio
 * (`robostage:ftc-awards:v1:<temporada>:<prêmio>`), só neste aparelho.
 * Toda leitura/escrita é protegida: storage cheio, bloqueado ou indisponível
 * não quebra a página.
 */
import { useCallback, useEffect, useState } from "react";

import { checklistStorageKey, sanitizeChecked, type Award } from "./awards";

const PREFIX = "robostage:ftc-awards:v1:";
/** Avisa as outras instâncias do hook na mesma aba (o evento `storage` só chega nas outras abas). */
const CHANGE_EVENT = "robostage:ftc-awards-change";

function read(season: string, award: Award): string[] {
  try {
    const raw = window.localStorage.getItem(checklistStorageKey(season, award.id));
    return raw ? sanitizeChecked(JSON.parse(raw), award) : [];
  } catch {
    return [];
  }
}

function write(season: string, awardId: string, checked: string[]) {
  try {
    const key = checklistStorageKey(season, awardId);
    if (checked.length) window.localStorage.setItem(key, JSON.stringify(checked));
    else window.localStorage.removeItem(key);
  } catch {
    /* sem armazenamento: o checklist vale só nesta visita */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Apaga os checklists de todos os prêmios da temporada. */
export function resetAllChecklists(season: string) {
  try {
    const prefix = `${PREFIX}${season}:`;
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* nada a apagar */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Itens marcados de um prêmio. Começa vazio (igual no servidor) e carrega depois de montar. */
export function useAwardChecklist(season: string, award: Award) {
  const [checked, setChecked] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setChecked(read(season, award));
    sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === checklistStorageKey(season, award.id)) sync();
    };
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, [season, award]);

  const toggle = useCallback(
    (id: string) => {
      const current = read(season, award);
      const next = current.includes(id) ? current.filter((v) => v !== id) : [...current, id];
      setChecked(next);
      write(season, award.id, next);
    },
    [season, award],
  );

  const reset = useCallback(() => {
    setChecked([]);
    write(season, award.id, []);
  }, [season, award]);

  return { checked, toggle, reset };
}

/** Progresso de todos os prêmios (para o selo dos cards). */
export function useAllChecklists(season: string, awards: readonly Award[]) {
  const [map, setMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const sync = () => {
      const next: Record<string, number> = {};
      for (const a of awards) next[a.id] = read(season, a).length;
      setMap(next);
    };
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [season, awards]);

  return map;
}
