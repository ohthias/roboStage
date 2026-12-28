"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Copy, MonitorPlay, QrCode, Smartphone, Timer } from "lucide-react";
import { Button, StickerTag, ToolButton, ToolDialog } from "@robostage/stageui";
import { toolButton } from "@/components/kit/classes";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import type { Etapa } from "../lib/rules";
import { ETAPA_SHEETS, SHEETS } from "../lib/sheets";

/** Só o que o ShowLive já faz hoje (conferido no repositório dele em dez/2026). */
const GAINS = [
  { icon: Smartphone, text: "Cada juiz avalia no próprio celular, com um código" },
  { icon: MonitorPlay, text: "Classificação ao vivo no telão, com pódio no fim" },
  { icon: QrCode, text: "O público acompanha pelo QR code, sem conta" },
  { icon: Timer, text: "O mesmo cronômetro em todas as telas" },
];

/** Convite para o ShowLive, com um telão de exemplo. */
export function ShowLiveCard({ onOpen }: { onOpen: () => void }) {
  return (
    <section aria-label="ShowLive" className="stage-ink stage-shadow overflow-hidden rounded-tl-2xl rounded-br-2xl bg-base-100">
      <div className="stage-night relative p-4 text-white" aria-hidden>
        <span className="absolute right-3 top-3"><StickerTag tone="primary" rotate={3} size="sm">Ao vivo</StickerTag></span>
        <p className="text-xs opacity-70">Telão de exemplo</p>
        <ol className="mt-3 space-y-1.5">
          {[["Equipe A", 92], ["Equipe B", 81], ["Equipe C", 74]].map(([n, v], i) => (
            <li key={n} className="flex items-center gap-2 text-sm">
              <span className="w-4 font-mono text-xs opacity-70">{i + 1}</span>
              <span className="relative h-7 flex-1 overflow-hidden rounded-tl-md rounded-br-md bg-white/10">
                <span className={i ? "absolute inset-y-0 left-0 bg-secondary" : "absolute inset-y-0 left-0 bg-primary"} style={{ width: `${v}%` }} />
                <span className="relative flex h-full items-center px-2 text-xs font-bold">{n}</span>
              </span>
              <span className="w-7 text-right font-mono text-xs font-bold">{v}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="p-4">
        <h3 className="text-lg font-black leading-tight tracking-tight">Vai ter público? Leve para o ShowLive.</h3>
        <ul className="mt-3 space-y-2">
          {GAINS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2 text-[13px] leading-snug">
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {text}
            </li>
          ))}
        </ul>
        <Button tone="primary" className="mt-4 w-full" iconLeft={<MonitorPlay size={17} />} onClick={onOpen}>Levar para o ShowLive</Button>
        <p className="mt-2 text-xs text-base-content/60">Mesma conta do RoboStage. Aqui, a avaliação fica num aparelho só.</p>
      </div>
    </section>
  );
}

/** Critérios em texto, para montar a avaliação por juízes do outro lado. */
export function criteriaText(etapa: Etapa): string {
  const ids = ETAPA_SHEETS[etapa].filter((id) => id !== "palco2" && id !== "stand");
  return ids
    .map((id) => {
      const name = id === "palco1" ? "Palco" : SHEETS[id].label;
      return [name, ...SHEETS[id].criteria.filter((c) => c.kind === "score").map((c) => `- ${c.label}: 0 a ${c.max}`)].join("\n");
    })
    .join("\n\n");
}

function CopyButton({ text, children, disabled }: { text: string; children: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <ToolButton
      icon={state === "done" ? <Check /> : <Copy />}
      disabled={disabled}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("done");
        } catch {
          setState("failed");
        }
      }}
    >
      {state === "done" ? "Copiado" : state === "failed" ? "Não foi possível copiar" : children}
    </ToolButton>
  );
}

export function ShowLiveDialog({ etapa, teams, onClose }: { etapa: Etapa; teams: string[]; onClose: () => void }) {
  const steps = [
    {
      title: "Crie o evento",
      text: "No ShowLive, escolha desafio próprio e “Avaliação por juízes”.",
      action: <a className={toolButton({ variant: "primary" })} href={`${SHOWLIVE_URL}/hub`} target="_blank" rel="noopener noreferrer">Abrir o ShowLive <ArrowUpRight /><span className="sr-only">(abre em nova aba)</span></a>,
    },
    {
      title: "Cole as equipes",
      text: teams.length ? `${teams.length} equipe(s), prontas para a lista do ShowLive.` : "Cadastre as equipes aqui ou direto no ShowLive.",
      action: <CopyButton text={teams.join("\n")} disabled={!teams.length}>Copiar equipes</CopyButton>,
    },
    {
      title: "Monte os critérios",
      text: "Copie os critérios de 2026 e seus máximos para preencher a avaliação.",
      action: <CopyButton text={criteriaText(etapa)}>Copiar critérios</CopyButton>,
    },
  ];
  return (
    <ToolDialog open size="md" onClose={onClose} title="Levar para o ShowLive" icon={<MonitorPlay />} footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}>
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-secondary font-mono text-sm font-bold text-secondary-content" aria-hidden>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{s.title}</p>
              <p className="mb-2 text-[13px] text-base-content/70">{s.text}</p>
              {s.action}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t border-base-300 pt-3 text-xs leading-relaxed text-base-content/60">
        O ShowLive ainda não tem um modelo pronto da Artística: os pesos por ficha, a melhor de duas apresentações e o desempate da OBR são calculados aqui na Central. Notas já lançadas não vão junto.
      </p>
    </ToolDialog>
  );
}
