"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ImageUp, Search } from "lucide-react";
import { Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolSpinner } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { getThinkLabMissionPacks } from "../../actions/missions";
import type { ArtItem, Item, LeagueKey, Tone } from "../../types";
import { ART, pieceTones } from "../../lib/art";
import type { ArtPiece } from "../../lib/art-kit";
import { PACK_LABEL } from "../../lib/stickers";
import { newId } from "../../lib/board";
import { ICON_GROUPS } from "../../lib/icons";
import { missionCard, sentenceCase, type MissionPack } from "../../lib/mission-cards";
import { Mini, TonePicker, WIDE } from "../bits";

export const DRAG_ITEMS = "application/x-thinklab-items";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type Tab = "stickers" | "art" | "icons" | "missions";

/** Adesivos (gerais e das competições do perfil), peças de robótica, ícones e missões. Clique põe na folha; arrastar escolhe o lugar. */
export function ArtPanel({ leagues, onInsert, onUpload }: { leagues: LeagueKey[]; onInsert: (items: Item[]) => void; onUpload: () => void }) {
  const [tab, setTab] = useState<Tab>("stickers");
  const [query, setQuery] = useState("");
  // Sem escolha, cada peça nasce com as cores dela.
  const [tone, setTone] = useState<Tone | null>(null);
  const [tone2, setTone2] = useState<Tone | null>(null);
  const q = plain(query.trim());

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2.5 p-3 pb-2">
        <Segmented<Tab>
          className={WIDE}
          label="Coleção"
          options={[
            { value: "stickers", label: "Adesivos" },
            { value: "art", label: "Peças" },
            { value: "icons", label: "Ícones" },
            { value: "missions", label: "Missões" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <ToolInput icon={<Search />} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tab === "missions" ? "Buscar missão" : "Buscar: garra, tempo, equipe"} aria-label="Buscar" />
        {tab !== "missions" && <TonePicker value={tone} onChange={setTone} label="Cor principal" />}
        {(tab === "art" || tab === "stickers") && (tone || tone2) && <TonePicker value={tone2} onChange={setTone2} label="Segunda cor" />}
        {tab !== "missions" && (tone || tone2) && (
          <button type="button" className={textLink("inline", "text-[13px]")} onClick={() => (setTone(null), setTone2(null))}>
            Voltar às cores de cada desenho
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
        {tab === "stickers" && <Stickers q={q} leagues={leagues} tone={tone} tone2={tone2} onInsert={onInsert} />}
        {tab === "art" && <Pieces list={PIECES} q={q} tone={tone} tone2={tone2} onInsert={onInsert} />}
        {tab === "icons" && <Icons q={q} tone={tone ?? "red"} onInsert={onInsert} />}
        {tab === "missions" && <Missions q={q} onInsert={onInsert} />}
      </div>
      <div className="border-t border-base-300 p-3">
        <ToolButton icon={<ImageUp />} className="w-full" onClick={onUpload}>
          Enviar uma imagem
        </ToolButton>
      </div>
    </div>
  );
}

/** Quadradinho que insere e também se arrasta. */
function Tile({ make, children }: { make: () => Item[]; children: React.ReactNode }) {
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_ITEMS, JSON.stringify(make()));
        e.dataTransfer.effectAllowed = "copy";
      }}
      className="min-w-0 [&>button]:w-full"
    >
      {children}
    </div>
  );
}

const TILE = "flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-lg p-1.5 text-center text-[11px] leading-tight text-base-content/80 hover:bg-base-content/[0.06] focus-visible:outline-2 focus-visible:outline-primary";

const PIECES = ART.filter((a) => !a.pack);

type PiecesProps = { q: string; tone: Tone | null; tone2: Tone | null; onInsert: (items: Item[]) => void };

/** As ligas do perfil primeiro, depois os gerais. */
function Stickers({ leagues, ...rest }: PiecesProps & { leagues: LeagueKey[] }) {
  const list = useMemo(() => [...leagues, "geral" as const].flatMap((k) => ART.filter((a) => a.pack === k)), [leagues]);
  return (
    <>
      <Pieces list={list} {...rest} />
      <p className="pt-1 text-[13px] text-base-content/70">
        {leagues.length ? `Mostrando ${leagues.map((l) => PACK_LABEL[l]).join(", ")} e os gerais. ` : "Há adesivos próprios para FLL, OBR, FTC, WRO e FRC. "}
        <Link href="/dashboard/settings?tab=ligas" className={textLink()}>
          Escolher ligas
        </Link>
      </p>
    </>
  );
}

function Pieces({ list: all, q, tone, tone2, onInsert }: PiecesProps & { list: ArtPiece[] }) {
  const groups = useMemo(() => {
    const list = all.filter((a) => !q || plain(`${a.label} ${a.tags ?? ""} ${a.group}`).includes(q));
    return [...new Set(list.map((a) => a.group))].map((g) => ({ name: g, pieces: list.filter((a) => a.group === g) }));
  }, [all, q]);
  const make = (a: ArtPiece, scale = 1.4): Item[] => {
    const own = pieceTones(a);
    return [{ id: newId(), type: "art", art: a.id, x: 0, y: 0, w: Math.round(a.w * scale), h: Math.round(a.h * scale), tone: tone ?? own.tone, tone2: tone2 ?? own.tone2, ...(a.sticker ? { cut: true } : {}) } satisfies ArtItem];
  };
  if (!groups.length) return <Nothing />;
  return groups.map((g) => (
    <section key={g.name} className="mb-3">
      <h3 className="mb-1 text-xs font-semibold text-base-content/70">{g.name}</h3>
      <div className="grid grid-cols-3 gap-1">
        {g.pieces.map((a) => (
          <Tile key={a.id} make={() => make(a)}>
            <button type="button" className={TILE} onClick={() => onInsert(make(a))}>
              <Mini items={make(a, 1)} className="h-16 w-full" />
              {a.label}
            </button>
          </Tile>
        ))}
      </div>
    </section>
  ));
}

function Icons({ q, tone, onInsert }: { q: string; tone: Tone; onInsert: (items: Item[]) => void }) {
  const icons = ICON_GROUPS.flatMap((g) => g.icons).filter((i) => !q || plain(`${i.label} ${(i.tags ?? []).join(" ")}`).includes(q));
  if (!icons.length) return <Nothing />;
  const make = (key: string): Item[] => [{ id: newId(), type: "icon", icon: key, x: 0, y: 0, w: 56, h: 56, tone }];
  return (
    <div className="grid grid-cols-5 gap-1">
      {icons.map((i) => (
        <Tile key={i.key} make={() => make(i.key)}>
          <button type="button" title={i.label} aria-label={i.label} className={TILE} onClick={() => onInsert(make(i.key))}>
            <Mini items={make(i.key)} className="size-8" />
          </button>
        </Tile>
      ))}
    </div>
  );
}

const Nothing = () => <p role="status" className="py-6 text-center text-[13px] text-base-content/70">Nada com esse nome.</p>;

function Missions({ q, onInsert }: { q: string; onInsert: (items: Item[]) => void }) {
  const [packs, setPacks] = useState<MissionPack[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const [season, setSeason] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    getThinkLabMissionPacks()
      .then((p) => alive && setPacks(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [tick]);

  if (failed)
    return (
      <div className="space-y-2 py-4 text-center text-[13px]">
        <p>Não foi possível buscar as missões.</p>
        <ToolButton size="xs" onClick={() => (setFailed(false), setTick((n) => n + 1))}>
          Tentar de novo
        </ToolButton>
      </div>
    );
  if (!packs)
    return (
      <p className="flex justify-center gap-2 py-6 text-[13px] text-base-content/70">
        <ToolSpinner size="xs" /> Buscando missões
      </p>
    );
  const leagues = (
    <Link href="/dashboard/settings?tab=ligas" className={textLink()}>
      Escolher ligas
    </Link>
  );
  if (!packs.length) return <p className="py-4 text-[13px] text-base-content/70">As missões vêm das ligas em que você participa ou tem interesse. {leagues}</p>;
  return (
    <div className="space-y-4">
      {packs.map((pack) => {
        const current = pack.seasons.find((s) => s.key === (season[pack.leagueId] ?? pack.defaultSeason)) ?? pack.seasons[0];
        const missions = (current?.missions ?? []).filter((m) => !q || plain(`${m.code} ${m.name} ${m.description}`).includes(q));
        return (
          <section key={pack.leagueId}>
            <div className="mb-1.5 flex items-center gap-2">
              <h3 className="min-w-0 flex-1 truncate text-xs font-semibold text-base-content/70">{pack.leagueName}</h3>
              {pack.seasons.length > 1 && (
                <ToolSelectBox className="w-32" aria-label={`Temporada de ${pack.leagueName}`} value={current?.key} onChange={(e) => setSeason((s) => ({ ...s, [pack.leagueId]: e.target.value }))}>
                  {pack.seasons.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </ToolSelectBox>
              )}
            </div>
            {pack.status === "soon" ? (
              <p className="text-[13px] text-base-content/70">{pack.note ?? "Esta liga ainda não tem missões aqui."}</p>
            ) : (
              <ul>
                {missions.map((m) => (
                  <li key={m.code}>
                    <Tile make={() => missionCard(m, current!.label)}>
                      <button type="button" onClick={() => onInsert(missionCard(m, current!.label))} className="flex w-full items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-base-content/[0.06] focus-visible:outline-2 focus-visible:outline-primary">
                        {m.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.image} alt="" loading="lazy" draggable={false} className="size-10 rounded-md border border-base-300 bg-white object-cover" />
                        ) : (
                          <span className="grid size-10 place-items-center rounded-md border border-base-300 text-[11px] font-semibold">{m.code}</span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">{sentenceCase(m.name)}</span>
                          <span className="text-xs text-base-content/70">
                            {m.code}, até {m.points} pts
                          </span>
                        </span>
                      </button>
                    </Tile>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <p className="text-[13px]">{leagues}</p>
    </div>
  );
}
