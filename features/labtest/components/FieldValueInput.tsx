"use client";

// ---------------------------------------------------------------------------
// Renderiza o input certo (número, sim/não, texto, seleção...) para um
// FieldDefinition. Usado pela execução em qualquer modo —
// é o que permite o modo Personalizado registrar lançamentos sem nenhum
// código específico.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import type { FieldDefinition, FieldValue } from "@/features/labtest/types";

/** Cronômetro do campo de duração: iniciar e parar preenche o valor (s). */
function Stopwatch({ label, onStop }: { label: string; onStop: (sec: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (startedAt === null) return;
    timer.current = window.setInterval(() => setNow(performance.now()), 100);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [startedAt]);
  const running = startedAt !== null;
  const elapsed = running ? Math.max(0, now - startedAt) / 1000 : 0;
  return (
    <button
      type="button"
      aria-label={running ? `Parar cronômetro de ${label}` : `Cronometrar ${label}`}
      aria-pressed={running}
      onClick={() => {
        if (running) {
          onStop(Math.round(((performance.now() - startedAt) / 1000) * 10) / 10);
          setStartedAt(null);
        } else {
          const t = performance.now();
          setNow(t);
          setStartedAt(t);
        }
      }}
      className={`btn btn-sm gap-1.5 ${running ? "btn-primary" : "btn-outline border-base-300"}`}
    >
      {running ? <Square className="size-3.5" /> : <Play className="size-3.5" />}
      {running ? <span className="font-mono tabular-nums">{elapsed.toFixed(1)} s</span> : "Cronometrar"}
    </button>
  );
}

const segBase =
  "cursor-pointer rounded-tl-lg rounded-br-lg px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function FieldValueInput({
  field,
  value,
  onChange,
  id,
  invalid = false,
}: {
  field: FieldDefinition;
  value: FieldValue["value"];
  onChange: (value: FieldValue["value"]) => void;
  id?: string;
  invalid?: boolean;
}) {
  const invalidCls = invalid ? "input-error" : "";

  switch (field.type) {
    case "boolean":
      return (
        <div
          role="radiogroup"
          aria-label={field.label}
          className="inline-flex gap-1 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/50 p-1"
        >
          {[
            { v: true, label: "Sim" },
            { v: false, label: "Não" },
          ].map((o) => {
            const active = value === o.v;
            return (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(active ? null : o.v)}
                className={`${segBase} ${
                  active
                    ? o.v
                      ? "bg-success text-success-content"
                      : "bg-base-content text-base-100"
                    : "text-base-content/55 hover:text-base-content"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      );

    case "select":
      return (
        <select
          id={id}
          className={`select w-full ${invalid ? "select-error" : ""}`}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Selecione…</option>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );

    case "text":
      return (
        <input
          id={id}
          type="text"
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          className={`input w-full ${invalidCls}`}
          placeholder="Escreva aqui"
        />
      );

    case "duration":
    case "number":
    default: {
      const min = field.type === "duration" ? 0 : (field.min ?? undefined);
      const max = field.max ?? undefined;
      const unit = field.unit ?? (field.type === "duration" ? "s" : null);
      return (
        <div className="flex flex-wrap items-center gap-2">
          <label className={`input w-full max-w-56 ${invalidCls}`}>
            <input
              id={id}
              type="number"
              inputMode="decimal"
              step="any"
              min={min}
              max={max}
              placeholder={
                min !== undefined && max !== undefined ? `${min} a ${max}` : "0"
              }
              value={typeof value === "number" ? value : ""}
              onChange={(e) =>
                onChange(e.target.value === "" ? null : Number(e.target.value))
              }
              className="grow tabular-nums"
            />
            {unit && (
              <span className="text-xs text-base-content/45">{unit}</span>
            )}
          </label>
          {field.type === "duration" && <Stopwatch label={field.label} onStop={(sec) => onChange(sec)} />}
          {field.targetValue != null && (
            <span className="font-mono text-xs text-base-content/50">
              meta {field.targetValue}
              {unit ? ` ${unit}` : ""}
            </span>
          )}
        </div>
      );
    }
  }
}
