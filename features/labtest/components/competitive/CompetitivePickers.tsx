"use client";

// Etapas 2 e 3 da criação no modo Competitivo: escolher a competição
// (modalidade) e o protocolo. Tudo vem do registry.

import Link from "next/link";
import { Check, History, Lock } from "lucide-react";
import { ToolBadge } from "@/components/stage/tool/Tool";
import { COMPETITIONS, type ModalityDefinition } from "@/features/labtest/competitions/registry";
import {
  ACCESS_LABEL,
  activeModalities,
  protocolsFor,
  type CompetitiveAccess,
  type LeagueAccess,
} from "@/features/labtest/competitions/access";
import { groupByCategory, mainIndicators } from "./presentation";
import { COMPETITION_ICONS, TONE_CLASSES } from "./visuals";

export type ModalityRef = { competition: string; modality: string };

export const modalityKey = (ref: ModalityRef | null) => (ref ? `${ref.competition}/${ref.modality}` : "");

export function CompetitionPicker({
  value,
  onChange,
  access,
  loading = false,
}: {
  value: ModalityRef | null;
  onChange: (ref: ModalityRef) => void;
  /** Acesso por modalidade (só aparecem as ligas ativas na conta). */
  access: CompetitiveAccess;
  loading?: boolean;
}) {
  const active = activeModalities(access);
  if (loading) {
    return <p className="text-sm text-base-content/55">Carregando as ligas da sua conta…</p>;
  }
  if (active.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-base-300 p-4 text-sm">
        <p className="font-semibold">Nenhuma liga ativa na sua conta.</p>
        <p className="mt-1 text-base-content/60">
          O Competitivo mostra só as competições das suas ligas. Ative FLL, OBR ou FTC e marque se a equipe participa ou só acompanha.
        </p>
        <Link href="/dashboard/settings?tab=ligas" className="mt-2 inline-block font-semibold text-primary hover:underline">
          Ir para Ligas e Competições
        </Link>
      </div>
    );
  }
  const groups = COMPETITIONS.map((competition) => ({
    competition,
    items: active.filter((m) => m.competition.id === competition.id),
  })).filter((g) => g.items.length > 0);

  return (
    <div role="radiogroup" aria-label="Competição" className="flex flex-col gap-4">
      {groups.map(({ competition, items }) => (
        <fieldset key={competition.id}>
          <legend className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/45">
            {competition.name}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {items.map(({ modality, key, access: level }) => {
              const selected = modalityKey(value) === key;
              const Icon = COMPETITION_ICONS[modality.icon];
              const tone = TONE_CLASSES[modality.tone];
              const { allowed, locked } = protocolsFor(modality, level);
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange({ competition: competition.id, modality: modality.id })}
                  className={`relative flex items-start gap-3 rounded-lg border p-3 text-left transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    selected ? `${tone.ring} ${tone.soft} ring-2` : "border-base-300 hover:border-base-content/25"
                  }`}
                >
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg ${tone.chip}`}>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold">{modality.name}</span>
                      <ToolBadge tone={level === "participant" ? "success" : "info"}>{ACCESS_LABEL[level]}</ToolBadge>
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-base-content/55">{modality.description}</span>
                    <span className="mt-1 block text-[11px] text-base-content/45">
                      {allowed.length} {allowed.length === 1 ? "protocolo" : "protocolos"}
                      {locked.length > 0 && ` · ${locked.length} para quem participa`}
                    </span>
                  </span>
                  {selected && <Check className="absolute right-3 top-3 size-4 text-primary" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export function ProtocolPicker({
  modality,
  value,
  onChange,
  access = "participant",
}: {
  modality: ModalityDefinition;
  value: string;
  onChange: (protocolId: string) => void;
  /** Quem só acompanha a liga vê os protocolos de entrada; os outros ficam bloqueados. */
  access?: LeagueAccess;
}) {
  const { allowed, locked } = protocolsFor(modality, access);
  return (
    <div role="radiogroup" aria-label="O que vocês vão treinar" className="flex flex-col gap-5">
      {groupByCategory(allowed).map((group) => (
        <fieldset key={group.category}>
          <legend className="mb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/45">{group.label}</legend>
          {group.hint && <p className="mb-2 text-xs text-base-content/50">{group.hint}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {group.protocols.map((protocol) => {
              const active = value === protocol.id;
              return (
                <button
                  key={protocol.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange(protocol.id)}
                  className={`relative flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active ? "border-primary bg-primary/5 ring-2 ring-primary/15" : "border-base-300 hover:border-base-content/25"
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-1.5 pr-5">
                    <span className="text-sm font-semibold">{protocol.cta ?? protocol.name}</span>
                    {protocol.legacy && (
                      <ToolBadge tone="info">
                        <History className="size-3" /> Pontuador da temporada
                      </ToolBadge>
                    )}
                  </span>
                  {protocol.cta && <span className="text-[11px] font-medium text-base-content/50">{protocol.name}</span>}
                  <span className="text-xs leading-5 text-base-content/55">{protocol.description}</span>
                  <span className="flex flex-wrap gap-1">
                    {mainIndicators(protocol).map((label) => (
                      <span key={label} className="rounded bg-base-200 px-1.5 py-0.5 text-[10px] text-base-content/60">
                        {label}
                      </span>
                    ))}
                  </span>
                  {active && <Check className="absolute right-3 top-3 size-4 text-primary" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {locked.length > 0 && (
        <LockedProtocols protocols={locked.map((p) => ({ id: p.id, label: p.cta ?? p.name, description: p.description }))} />
      )}
    </div>
  );
}

/** Protocolos de quem participa da liga, mostrados a quem só acompanha. */
export function LockedProtocols({ protocols }: { protocols: { id: string; label: string; description: string }[] }) {
  return (
    <div className="rounded-lg border border-dashed border-base-300 p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Lock className="size-4 text-base-content/50" /> Para equipes que participam da liga
      </p>
      <p className="mt-0.5 text-xs text-base-content/55">
        Você acompanha esta liga. Para treinar com todos os protocolos, marque em Ligas e Competições que a equipe participa.{" "}
        <Link href="/dashboard/settings?tab=ligas" className="font-semibold text-primary hover:underline">
          Atualizar minhas ligas
        </Link>
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {protocols.map((p) => (
          <li key={p.id} className="rounded-full border border-base-300 px-2.5 py-0.5 text-xs text-base-content/55" title={p.description}>
            {p.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
