"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Shuffle } from "lucide-react";
import { Stepper } from "@robostage/stageui";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolTextarea } from "@/components/kit";
import { makeGroups, parseRoster, shuffle } from "../../lib/organize";

/** Os nomes ficam só neste navegador: são de menores, e a plataforma não precisa deles. */
const rosterKey = (className: string | null) => `robostage:turma:${className ?? "sem-turma"}`;
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const write = (key: string, value: string) => {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    /* vale até fechar */
  }
};

function useRoster(className: string | null) {
  // Os painéis só existem depois de um clique: aqui já é o navegador.
  const [raw, setRaw] = useState(() => read(rosterKey(className)));
  const edit = (v: string) => {
    setRaw(v);
    write(rosterKey(className), v);
  };
  return { raw, edit, names: parseRoster(raw) };
}
function RosterField({ className, raw, count, onChange }: { className: string | null; raw: string; count: number; onChange: (v: string) => void }) {
  return (
    <details className="mt-6 text-sm" open={count === 0}>
      <summary className="cursor-pointer font-semibold">
        Nomes{className ? ` da turma ${className}` : ""} ({count})
      </summary>
      <ToolTextarea aria-label="Nomes da turma, um por linha" rows={6} className="mt-2" placeholder={"Um por linha\nPrimeiro nome basta"} value={raw} onChange={(e) => onChange(e.target.value)} />
      <p className="mt-1">Ficam só neste navegador. Não vão para o RoboStage.</p>
    </details>
  );
}

export function ClassPicker({ className }: { className: string | null }) {
  const { raw, edit, names } = useRoster(className);
  const [out, setOut] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const [again, setAgain] = useState(false);
  const [rolling, setRolling] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => clearInterval(timer.current ?? undefined), []);
  const pool = again ? names : names.filter((n) => !out.includes(n));

  const draw = () => {
    const winner = shuffle(pool)[0];
    if (!winner) return;
    const land = () => {
      setShown(winner);
      setOut((o) => [...o, winner]);
      setRolling(false);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || pool.length < 3) return land();
    setRolling(true);
    let i = 0;
    timer.current = setInterval(() => {
      if (++i < 14) return setShown(pool[i % pool.length]);
      clearInterval(timer.current!);
      land();
    }, 80);
  };
  return (
    <div>
      <p role="status" aria-live={rolling ? "off" : "polite"} className="grid min-h-32 place-items-center rounded-xl bg-neutral-900 p-4 text-center text-4xl font-black text-white [overflow-wrap:anywhere]">
        {shown ?? "?"}
      </p>
      <ToolButton size="md" variant="primary" icon={<Shuffle />} className="mt-3 w-full" disabled={!pool.length || rolling} onClick={draw}>
        {names.length && !pool.length ? "Todos já foram" : "Sortear"}
      </ToolButton>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex items-center gap-2">
          <ToolCheckbox checked={again} onChange={(e) => setAgain(e.target.checked)} /> Pode repetir
        </label>
        {out.length > 0 && (
          <ToolButton
            onClick={() => {
              setOut([]);
              setShown(null);
            }}
          >
            Recomeçar
          </ToolButton>
        )}
      </div>
      {out.length > 0 && !again && <p className="mt-2 text-sm">Já foram: {out.join(", ")}</p>}
      <RosterField className={className} raw={raw} count={names.length} onChange={edit} />
    </div>
  );
}

export function GroupMaker({ className }: { className: string | null }) {
  const { raw, edit, names } = useRoster(className);
  const [size, setSize] = useState(4);
  const [groups, setGroups] = useState<string[][]>([]);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-base font-semibold">Pessoas por grupo</span>
        <Stepper label="Pessoas por grupo" value={size} min={2} max={10} onChange={setSize} />
      </div>
      <ToolButton size="md" variant="primary" icon={<Shuffle />} className="mt-3 w-full" disabled={names.length < 2} onClick={() => setGroups(makeGroups(names, size))}>
        {groups.length ? "Misturar de novo" : "Formar grupos"}
      </ToolButton>
      <ol className="mt-4 space-y-3" aria-live="polite">
        {groups.map((g, i) => (
          <li key={i} className="border-l-4 border-neutral-900 pl-3">
            <strong className="text-lg">Grupo {i + 1}</strong>
            <span className="block text-lg">{g.join(", ")}</span>
          </li>
        ))}
      </ol>
      <RosterField className={className} raw={raw} count={names.length} onChange={edit} />
    </div>
  );
}

type Team = { name: string; points: number };
export function Scoreboard({ id }: { id: string }) {
  const key = `robostage:placar:${id}`;
  const [teams, setTeams] = useState<Team[]>(() => {
    try {
      const d = JSON.parse(read(key) || "[]") as Team[];
      if (Array.isArray(d) && d.length) return d.slice(0, 12).map((t) => ({ name: String(t.name ?? "").slice(0, 30), points: Number(t.points) || 0 }));
    } catch {
      /* começa do zero */
    }
    return [{ name: "Grupo 1", points: 0 }, { name: "Grupo 2", points: 0 }];
  });
  const put = (next: Team[]) => {
    setTeams(next);
    write(key, JSON.stringify(next));
  };
  const top = Math.max(1, ...teams.map((t) => t.points));
  return (
    <div>
      <ul className="space-y-4">
        {teams.map((t, i) => (
          <li key={i}>
            <div className="flex items-center gap-2">
              <ToolInput className="min-w-0 flex-1 font-semibold" aria-label={`Nome do grupo ${i + 1}`} maxLength={30} value={t.name} onChange={(e) => put(teams.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <ToolButton size="md" icon={<Minus />} aria-label={`Tirar ponto de ${t.name}`} disabled={t.points === 0} onClick={() => put(teams.map((x, j) => (j === i ? { ...x, points: x.points - 1 } : x)))} />
              <span className="w-10 text-center text-3xl font-black tabular-nums" aria-live="polite">
                {t.points}
              </span>
              <ToolButton size="md" variant="primary" icon={<Plus />} aria-label={`Dar ponto a ${t.name}`} onClick={() => put(teams.map((x, j) => (j === i ? { ...x, points: x.points + 1 } : x)))} />
            </div>
            <span className="mt-1.5 block h-2 rounded-sm bg-neutral-200">
              <span className="block h-full rounded-sm bg-secondary motion-safe:transition-[width]" style={{ width: `${(t.points / top) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex gap-2">
        <ToolButton icon={<Plus />} disabled={teams.length >= 12} onClick={() => put([...teams, { name: `Grupo ${teams.length + 1}`, points: 0 }])}>
          Grupo
        </ToolButton>
        <ToolButton disabled={teams.length <= 1} onClick={() => put(teams.slice(0, -1))}>
          Tirar o último
        </ToolButton>
        <ToolButton onClick={() => put(teams.map((t) => ({ ...t, points: 0 })))}>Zerar</ToolButton>
      </div>
    </div>
  );
}
