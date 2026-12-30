"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimSeat, releaseSeat, saveRoomPart } from "../actions";
import { HEARTBEAT_MS, POLL_MS, ROOM_PARTS, type RoomData, type RoomPart, type RoomState } from "../lib/room";

/** espera a pessoa parar de mexer antes de mandar para a sala, ms */
const SAVE_MS = 1200;

export interface Room {
  id: string;
  state: RoomState | null;
  error: string | null;
  busy: RoomPart | null;
  mine: (p: RoomPart) => boolean;
  claim: (p: RoomPart) => Promise<void>;
  release: (p: RoomPart) => Promise<void>;
  /** manda a parte; só vale para quem está no lugar dela */
  push: <P extends RoomPart>(p: P, value: NonNullable<RoomData[P]>) => void;
}

/** o que a sala tem agora; usado também para abrir a página já com tudo */
export async function fetchRoom(id: string, known: Partial<Record<RoomPart, number>> = {}): Promise<RoomState> {
  const query = new URLSearchParams(Object.entries(known).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`/api/quickbrick/sala/${id}?${query}`, { cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? (res.status === 401 ? "Entre na sua conta para abrir a sala." : "Não foi possível falar com a sala agora."));
  return body as RoomState;
}

/**
 * Acompanha a sala: pergunta a cada poucos segundos, com a aba à vista, o que mudou.
 * `onData` recebe só o que veio dos outros; o que a própria pessoa edita nunca volta.
 */
export function useRoom(id: string | null, first: RoomState | null, onData: (data: Partial<RoomData>) => void): Room | null {
  const [state, setState] = useState(first);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<RoomPart | null>(null);
  const known = useRef<Record<RoomPart, number>>(first?.revs ?? { robot: 0, program: 0, arena: 0 });
  const held = useRef(new Set<RoomPart>(ROOM_PARTS.filter((p) => first?.seats[p]?.mine)));
  /** partes cujo primeiro aviso já passou: ao sentar, a tela repete o que a sala já tem */
  const primed = useRef(new Set<RoomPart>());
  const deliver = useRef(onData);
  useEffect(() => {
    deliver.current = onData;
  });

  const poll = useCallback(async () => {
    if (!id) return;
    try {
      const next = await fetchRoom(id, known.current);
      const fresh: Partial<RoomData> = {};
      for (const p of ROOM_PARTS) {
        // enquanto o lugar é meu, a versão daqui é a que vale
        if (held.current.has(p) && next.seats[p]?.mine) continue;
        if (p in next.data) Object.assign(fresh, { [p]: next.data[p] });
        known.current[p] = next.revs[p];
      }
      held.current = new Set(ROOM_PARTS.filter((p) => next.seats[p]?.mine));
      for (const p of ROOM_PARTS) if (!held.current.has(p)) primed.current.delete(p);
      if (Object.keys(fresh).length) deliver.current(fresh);
      setState(next);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível falar com a sala agora.");
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      if (!document.hidden) await poll();
      if (!stop) timer = setTimeout(loop, POLL_MS);
    };
    timer = setTimeout(loop, first ? POLL_MS : 0);
    const beat = setInterval(() => {
      if (!document.hidden) for (const p of held.current) void claimSeat(id, p);
    }, HEARTBEAT_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
      clearInterval(beat);
    };
  }, [id, first, poll]);

  /* ------------------------------ envio ------------------------------ */
  const waiting = useRef(new Map<RoomPart, object>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sending = useRef<Promise<void> | null>(null);
  const later = useRef(() => {});
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (sending.current) await sending.current;
    if (!id || !waiting.current.size) return;
    const work = async () => {
      for (const [p, value] of [...waiting.current]) {
        waiting.current.delete(p);
        if (!held.current.has(p)) continue;
        const r = await saveRoomPart(id, p, known.current[p], JSON.stringify(value)).catch(() => null);
        if (r?.ok) {
          known.current[p] = r.data.rev;
          setError(null);
          continue;
        }
        if (r) {
          // perdeu o lugar: a próxima volta traz o que está na sala
          held.current.delete(p);
          known.current[p] = 0;
          setError(r.error);
          void poll();
        } else {
          // sem internet: guarda e tenta de novo
          if (!waiting.current.has(p)) waiting.current.set(p, value);
          setError("Sem conexão. O que você fez vai para a sala quando ela voltar.");
          timer.current = setTimeout(() => later.current(), POLL_MS);
        }
      }
    };
    sending.current = work().finally(() => {
      sending.current = null;
    });
    await sending.current;
  }, [id, poll]);
  useEffect(() => {
    later.current = () => void flush();
  }, [flush]);
  useEffect(() => {
    const now = () => later.current();
    window.addEventListener("pagehide", now);
    return () => {
      window.removeEventListener("pagehide", now);
      now();
    };
  }, []);

  const push = useCallback<Room["push"]>((p, value) => {
    if (!held.current.has(p)) return;
    if (!primed.current.has(p)) {
      primed.current.add(p);
      // sala vazia: o que está na tela vira o começo dela
      if (known.current[p] > 0) return;
    }
    waiting.current.set(p, value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => later.current(), SAVE_MS);
  }, []);
  const act = useCallback(
    async (p: RoomPart, run: () => Promise<{ ok: boolean; error?: string }>) => {
      setBusy(p);
      const r = await run().catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." }));
      await poll();
      if (!r.ok) setError(r.error ?? null);
      setBusy(null);
    },
    [poll],
  );
  const claim = useCallback((p: RoomPart) => act(p, () => claimSeat(id!, p)), [act, id]);
  const release = useCallback(
    async (p: RoomPart) => {
      await flush();
      await act(p, () => releaseSeat(id!, p));
    },
    [act, flush, id],
  );
  if (!id) return null;
  return { id, state, error, busy, mine: (p) => !!state?.seats[p]?.mine, claim, release, push };
}
