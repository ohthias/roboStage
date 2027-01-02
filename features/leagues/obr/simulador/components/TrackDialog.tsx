"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Dices, Link2, Map as MapIcon, Shuffle, Undo2 } from "lucide-react";
import { PlainCard, Segmented, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { toolButton } from "@/components/kit";
import { CellArt, SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { openArena } from "../lib/arenas";
import { EXAMPLES } from "../lib/examples";
import { DRAW_LEVELS, drawKey, MAX_DRAW, parseDraw, type DrawLevel } from "../lib/tracks";

/** a pista em miniatura, só os ladrilhos com linha */
export function TrackArt({ arena, className }: { arena: Project; className?: string }) {
  const tiles = arena.boards.flatMap((b) => b.tiles.flatMap((t, i) => (t.shape === "empty" ? [] : [{ t, x: b.col + (i % 3), y: b.row + Math.floor(i / 3) }])));
  const { hasRoom } = useMemo(() => arenaToStage(arena), [arena]);
  const room = hasRoom ? [{ x: arena.roomPos.col, y: arena.roomPos.row }, { x: arena.roomPos.col + 2, y: arena.roomPos.row + 2 }] : [];
  const xs = [...tiles, ...room].map((c) => c.x);
  const ys = [...tiles, ...room].map((c) => c.y);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  return (
    <svg viewBox={`${x0 * 30 - 6} ${y0 * 30 - 6} ${(Math.max(...xs) - x0 + 1) * 30 + 12} ${(Math.max(...ys) - y0 + 1) * 30 + 12}`} className={className} aria-hidden>
      <SvgDefs />
      {hasRoom && <rect x={arena.roomPos.col * 30} y={arena.roomPos.row * 30} width="90" height="90" rx="2" fill="#e7e2d6" stroke="#94a3b8" strokeWidth="2" />}
      {tiles.map(({ t, x, y }) => (
        <g key={`${x},${y}`} transform={`translate(${x * 30} ${y * 30})`}>
          <rect width="30" height="30" fill="#fff" stroke="#cbd5e1" strokeWidth=".4" />
          <CellArt tile={t} />
        </g>
      ))}
    </svg>
  );
}

const ART = "h-28 w-full bg-base-200/70 p-1";
const facts = (arena: Project) => {
  const a = analyzePath(arena);
  return `${a.tileCount} ladrilhos, ${a.total} pontos no percurso`;
};
type Source = "train" | "draw" | "mine";

export default function TrackDialog({ open, onClose, current, mine, varied, onPick, onVary }: { open: boolean; onClose: () => void; /** pista aberta */ current: string; mine: LibraryItem[]; /** os elementos já estão fora do lugar original */ varied: boolean; onPick: (key: string) => void; /** `null` volta ao desenho original */ onVary: (on: boolean) => void }) {
  const drawn = parseDraw(current);
  const [source, setSource] = useState<Source>(drawn ? "draw" : current.startsWith("my:") ? "mine" : "train");
  const [level, setLevel] = useState<DrawLevel>(drawn?.level ?? 1);
  const [seed, setSeed] = useState(drawn?.seed ?? 1);
  const { addToast } = useToast();
  const train = useMemo(() => (open ? EXAMPLES.map((e) => ({ e, arena: e.arena() })) : []), [open]);
  const own = useMemo(() => (open && source === "mine" ? mine.flatMap((m) => (openArena(`my:${m.id}`) ? [{ m, arena: openArena(`my:${m.id}`)!.arena }] : [])) : []), [open, source, mine]);
  const key = drawKey(level, seed);
  const preview = useMemo(() => (open && source === "draw" ? openArena(key)!.arena : null), [open, source, key]);
  const pick = (k: string) => {
    onPick(k);
    onClose();
  };
  const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      size="xl"
      icon={<MapIcon />}
      title="Escolher a pista"
      bodyClassName="min-h-[min(28rem,60vh)]"
      footer={
        <div className="flex w-full flex-wrap justify-between gap-2">
          <ToolButton icon={varied ? <Undo2 /> : <Shuffle />} title="Obstáculos, gaps e lombadas trocam de ladrilho; o caminho e os pontos ficam iguais" onClick={() => onVary(!varied)}>
            {varied ? "Elementos no lugar original" : "Mudar os elementos de lugar"}
          </ToolButton>
          <Link href="/obr/quickbrick/criador-de-arenas" className={toolButton()}>
            Desenhar uma pista
          </Link>
        </div>
      }
    >
      <Segmented<Source>
        label="De onde vem a pista"
        className="mb-3"
        value={source}
        onChange={setSource}
        options={[
          { value: "train", label: "Para treinar" },
          { value: "draw", label: "Sortear" },
          { value: "mine", label: "Minhas pistas" },
        ]}
      />
      {source === "train" && (
        <div className={grid}>
          {train.map(({ e, arena }) => (
            <PlainCard key={e.id} title={e.label} description={e.goal} selected={current === `ex:${e.id}`} onClick={() => pick(`ex:${e.id}`)} media={<TrackArt arena={arena} className={ART} />} meta={<ToolBadge>{e.level}</ToolBadge>} />
          ))}
        </div>
      )}
      {source === "draw" && preview && (
        <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
          <TrackArt arena={preview} className="h-64 w-full rounded-lg border border-base-300 bg-base-200/70 p-2" />
          <div className="flex flex-col items-start gap-3">
            <Segmented label="Dificuldade" value={String(level)} onChange={(v) => setLevel(Number(v) as DrawLevel)} options={DRAW_LEVELS.map((l) => ({ value: String(l.id), label: l.label }))} />
            <p className="text-base-content/70">{DRAW_LEVELS[level - 1].note}</p>
            <p>{facts(preview)}</p>
            <div className="flex items-end gap-2">
              <label className="flex w-28 flex-col gap-1 text-xs font-semibold text-base-content/70">
                Número da pista
                <ToolInput type="number" min={1} max={MAX_DRAW} value={seed} onChange={(e) => setSeed(Math.max(1, Math.min(MAX_DRAW, Math.round(Number(e.target.value)) || 1)))} />
              </label>
              <ToolButton icon={<Dices />} onClick={() => setSeed(1 + Math.floor(Math.random() * MAX_DRAW))}>
                Sortear outra
              </ToolButton>
            </div>
            <div className="flex flex-wrap gap-2">
              <ToolButton variant="primary" onClick={() => pick(key)}>
                Usar esta pista
              </ToolButton>
              <ToolButton
                icon={<Link2 />}
                onClick={() =>
                  navigator.clipboard.writeText(`${window.location.origin}/obr/simulador?arena=${key}`).then(
                    () => addToast("Link copiado. Quem abrir recebe esta mesma pista."),
                    () => addToast(`Não foi possível copiar. Passe o nível e o número: ${DRAW_LEVELS[level - 1].label}, ${seed}.`, "error"),
                  )
                }
              >
                Copiar link
              </ToolButton>
            </div>
            <p className="text-xs text-base-content/70">O mesmo número dá sempre a mesma pista, para a turma toda treinar igual. Seu programa passa de uma pista sorteada para a outra.</p>
          </div>
        </div>
      )}
      {source === "mine" &&
        (own.length ? (
          <div className={grid}>
            {own.map(({ m, arena }) => (
              <PlainCard key={m.id} title={m.name} selected={current === `my:${m.id}`} onClick={() => pick(`my:${m.id}`)} media={<TrackArt arena={arena} className={ART} />} meta={facts(arena)} />
            ))}
          </div>
        ) : (
          <ToolEmpty
            icon={<MapIcon />}
            title="Nenhuma pista sua neste navegador"
            description="O que você desenha no Criador de Arenas aparece aqui."
            action={
              <Link href="/obr/quickbrick/criador-de-arenas" className={toolButton({ size: "xs" })}>
                Desenhar uma pista
              </Link>
            }
          />
        ))}
    </ToolDialog>
  );
}
