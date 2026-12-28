"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Armchair, Box, Camera, Expand, Eye, Focus, Grid3x3, Layers, Lightbulb, RotateCcw, Save, ScanLine } from "lucide-react";
import { SvgDefs } from "@/features/quickbrick/arena-builder/components/TileSvg";
import { PlanFloor } from "@/features/quickbrick/shared/components/stage/PlanArt";
import { svgToCanvas } from "@/features/quickbrick/shared/lib/stage-core/raster";
import type { CameraPreset, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { base64ToBlob, getBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { StageEngine, type Deck, type DynamicActor, type EngineCallbacks, type Floorplan, type GizmoMode, type Overlay, type PickKind, type Quality, type ViewPreset } from "@/features/quickbrick/shared/lib/stage3d/engine";
import type { ScreenSource } from "@/features/quickbrick/shared/lib/stage3d/screen";
import { parseModel } from "@/features/quickbrick/shared/lib/stage3d/models";
import { ToolSelectBox, toolGroup } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export interface CameraRequest {
  nonce: number;
  preset?: ViewPreset;
  pose?: Pick<CameraPreset, "position" | "target" | "fov" | "ortho">;
  follow?: string | null;
  /** enquadra a cena toda vista desta direção, em qualquer tamanho de tela */
  fit?: { x: number; y: number; z: number };
}

interface Props {
  spec: StageSpec;
  actors?: DynamicActor[];
  overlay?: Overlay;
  lightOverrides?: Map<string, { intensity: number; color: string }>;
  selection?: string[];
  hiddenObjects?: Set<string>;
  continuous?: boolean;
  gizmo?: { id: string; kind: PickKind; mode: GizmoMode; snap: boolean } | null;
  lightHelpers?: boolean;
  onPick?: EngineCallbacks["onPick"];
  onTransform?: EngineCallbacks["onTransform"];
  /** peças que se arrastam direto no 3D */
  canGrab?: EngineCallbacks["canGrab"];
  onGrab?: EngineCallbacks["onGrab"];
  onSaveCamera?: (pose: Pick<CameraPreset, "position" | "target" | "fov" | "ortho">) => void;
  cameraRequest?: CameraRequest | null;
  onEngine?: (e: StageEngine | null) => void;
  /** placas elevadas e a folha de desenhos que elas recortam (mm) */
  decks?: { list: Deck[]; key: string; art: ReactNode; width: number; height: number };
  /** desenho extra na textura do piso (mm); troque `key` quando ele mudar */
  floorArt?: { key: string; node: ReactNode };
  /** tablados soltos no lugar do palco inteiro (arena do Resgate) */
  floorplan?: Floorplan;
  /** esconde a barra de ferramentas (modo apresentação) */
  bare?: boolean;
  /** o que passa no telão */
  screen?: ScreenSource;
  /** mostra o entorno do evento e as opções de peça (editores de palco e de cenas) */
  studio?: boolean;
  /** Esconde a dica de uso do rodapé (a barra do editor fica ali). */
  hideHint?: boolean;
  initialView?: ViewPreset;
  className?: string;
}

const VIEWS: { id: ViewPreset; label: string }[] = [
  { id: "audience", label: "Plateia" },
  { id: "top", label: "Superior" },
  { id: "front", label: "Frontal" },
  { id: "side", label: "Lateral" },
  { id: "back", label: "Traseira" },
  { id: "iso", label: "Isométrica" },
];

/** visualizador 3D: o motor compartilhado + barra de câmera/qualidade + textura do piso */
export default function Viewport3D(props: Props) {
  const { spec, actors, overlay, lightOverrides, selection, hiddenObjects, continuous, gizmo, lightHelpers, cameraRequest, bare, initialView = "iso" } = props;
  const host = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const floorSvg = useRef<SVGSVGElement>(null);
  const deckSvg = useRef<SVGSVGElement>(null);
  const engineRef = useRef<StageEngine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [around, setAround] = useState(true);
  const [open, setOpen] = useState(false);
  const { studio } = props;
  const [ortho, setOrtho] = useState(false);
  const [quality, setQuality] = useState<Quality>("auto");
  const [technical, setTechnical] = useState(false);
  const cbRef = useRef(props);
  useEffect(() => {
    cbRef.current = props;
  });

  // cria/destroi o motor
  useEffect(() => {
    if (!host.current) return;
    const e = new StageEngine(host.current, {
      onPick: (id, kind, add) => cbRef.current.onPick?.(id, kind, add),
      ...(props.canGrab ? { canGrab: (id: string) => !!cbRef.current.canGrab?.(id), onGrab: (...a: Parameters<NonNullable<EngineCallbacks["onGrab"]>>) => cbRef.current.onGrab?.(...a) } : {}),
      onTransform: (id, kind, patch, final) => cbRef.current.onTransform?.(id, kind, patch, final),
    });
    if (!e.ok) {
      setError(e.error ?? "WebGL indisponível");
      e.dispose();
      return;
    }
    engineRef.current = e;
    e.setView(initialView);
    cbRef.current.onEngine?.(e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // encerra com o canvas ainda na página: depois disso o OrbitControls não acha o
  // `document` para tirar o ouvinte de teclado, e a tela fechada fica na memória
  useLayoutEffect(
    () => () => {
      if (!engineRef.current) return;
      cbRef.current.onEngine?.(null);
      engineRef.current.dispose();
      engineRef.current = null;
    },
    [],
  );

  // modelos importados
  const assetsKey = spec.assets.map((a) => a.id + a.blobKey + a.unitScale).join("|");
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const assets = spec.assets;
    e.setAssetResolver(async (id) => {
      const a = assets.find((x) => x.id === id);
      if (!a) return null;
      const blob = (await getBlob(a.blobKey)) ?? (a.data ? base64ToBlob(a.data) : null);
      if (!blob) return null;
      const info = await parseModel(await blob.arrayBuffer(), a.format);
      return info.object;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetsKey]);

  useEffect(() => {
    engineRef.current?.setSpec(spec, { hiddenObjects });
  }, [spec, hiddenObjects]);
  const { floorplan } = props;
  useEffect(() => {
    engineRef.current?.setFloorplan(floorplan ?? null);
  }, [floorplan]);

  // textura do piso a partir da planta 2D
  const floorKey = useMemo(
    () => JSON.stringify([spec.stage, spec.floor, spec.track.boards, spec.trackVisible, spec.markings, spec.drawings, spec.layers, spec.objects.filter((o) => o.kind.startsWith("zone-")).map((o) => [o.x, o.y, o.w, o.d, o.rot, o.color, o.visible, o.name, o.scale])]),
    [spec],
  );
  useEffect(() => {
    let alive = true;
    const id = setTimeout(async () => {
      const svg = floorSvg.current;
      if (!svg) return;
      const max = Math.max(spec.stage.width, spec.stage.depth) > (cbRef.current.floorplan ? 3000 : 5000) ? 4096 : 2048;
      const canvas = await svgToCanvas(svg, max, null).catch(() => null);
      // a tela pode ter fechado (ou mudado) enquanto o desenho era feito
      if (alive) engineRef.current?.setFloorTexture(canvas);
    }, 120);
    return () => {
      alive = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorKey, props.floorArt?.key]);

  const deckList = props.decks?.list;
  useEffect(() => {
    if (deckList) engineRef.current?.setDecks(deckList);
  }, [deckList]);
  const deckKey = props.decks?.key;
  useEffect(() => {
    if (!deckKey) return;
    let alive = true;
    const svg = deckSvg.current;
    if (svg)
      svgToCanvas(svg, 4096)
        .then((c) => alive && engineRef.current?.setDeckTexture(c))
        .catch(() => {});
    return () => {
      alive = false;
    };
  }, [deckKey]);

  useEffect(() => {
    if (actors) engineRef.current?.setActors(actors);
  }, [actors]);
  useEffect(() => {
    if (overlay) engineRef.current?.setOverlay(overlay);
  }, [overlay]);
  useEffect(() => {
    if (lightOverrides) engineRef.current?.setLightOverrides(lightOverrides);
  }, [lightOverrides]);
  useEffect(() => {
    engineRef.current?.setSelection(selection ?? []);
  }, [selection]);
  useEffect(() => {
    engineRef.current?.setContinuous(!!continuous);
  }, [continuous]);
  useEffect(() => {
    engineRef.current?.setGizmo(gizmo ? { id: gizmo.id, kind: gizmo.kind } : null, gizmo?.mode, gizmo?.snap);
  }, [gizmo?.id, gizmo?.kind, gizmo?.mode, gizmo?.snap, spec, gizmo]);
  useEffect(() => {
    engineRef.current?.setLightHelpers(!!lightHelpers);
  }, [lightHelpers]);
  useEffect(() => {
    engineRef.current?.setSurroundings(!!studio && around);
  }, [studio, around]);
  const { screen } = props;
  useEffect(() => {
    if (!screen) return;
    const push = () => engineRef.current?.setScreen(screen.canvas, screen.active());
    push();
    return screen.subscribe(push);
  }, [screen]);
  useEffect(() => {
    engineRef.current?.setExplode(open ? 1 : 0);
  }, [open]);
  useEffect(() => {
    engineRef.current?.setTechnical(technical);
  }, [technical]);
  useEffect(() => {
    const e = engineRef.current;
    if (!e || !cameraRequest) return;
    if (cameraRequest.follow !== undefined) e.setFollow(cameraRequest.follow);
    if (cameraRequest.fit) e.fitStage(cameraRequest.fit);
    else if (cameraRequest.pose) e.setCameraPose(cameraRequest.pose);
    else if (cameraRequest.preset) {
      if (cameraRequest.preset === "top") e.setOrtho(true);
      e.setView(cameraRequest.preset);
    }
    // o botão orto/persp reflete a câmera depois da troca
    const id = requestAnimationFrame(() => setOrtho(e.isOrtho()));
    return () => cancelAnimationFrame(id);
  }, [cameraRequest]);

  function view(v: ViewPreset) {
    const e = engineRef.current;
    if (!e) return;
    if (v === "top" && !ortho) {
      e.setOrtho(true);
      setOrtho(true);
    }
    e.setView(v);
  }

  function toggleFullscreen() {
    const el = wrap.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  }

  return (
    <div ref={wrap} className={`relative h-full min-h-[240px] w-full overflow-hidden bg-slate-900 ${props.className ?? ""}`}>
      <div ref={host} className="absolute inset-0" />
      {/* planta escondida que vira textura do piso */}
      <svg ref={floorSvg} viewBox={`0 0 ${spec.stage.width} ${spec.stage.depth}`} width="1" height="1" className="pointer-events-none absolute -left-[9999px] top-0" aria-hidden>
        <SvgDefs />
        <PlanFloor spec={spec} options={floorplan ? { tileLabels: false } : undefined} />
        {props.floorArt?.node}
      </svg>
      {props.decks && (
        <svg ref={deckSvg} viewBox={`0 0 ${props.decks.width} ${props.decks.height}`} width="1" height="1" className="pointer-events-none absolute -left-[9999px] top-0" aria-hidden>
          <SvgDefs />
          {props.decks.art}
        </svg>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-200">
          <div>
            <Box className="mx-auto mb-2 opacity-60" />
            Este dispositivo não conseguiu iniciar a visualização 3D ({error}). O editor 2D continua disponível.
          </div>
        </div>
      )}
      {!bare && !error && (
        <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1">
          <div className={toolGroup}>
            {VIEWS.map((v) => (
              <ToolButton key={v.id} variant="ghost" size="xs" className="bg-base-100/90" onClick={() => view(v.id)} title={`Vista ${v.label.toLowerCase()}`}>
                {v.label}
              </ToolButton>
            ))}
          </div>
          <ToolButton
            size="xs" active={ortho} className="bg-base-100/90"
            onClick={() => {
              engineRef.current?.setOrtho(!ortho);
              setOrtho(!ortho);
            }}
            title="Alternar câmera ortográfica/perspectiva"
          >
            {ortho ? <Grid3x3 size={12} /> : <Eye size={12} />} {ortho ? "Orto" : "Persp."}
          </ToolButton>
          <ToolButton size="xs" className="bg-base-100/90" onClick={() => engineRef.current?.frameAll()} title="Enquadrar tudo">
            <Focus size={12} />
          </ToolButton>
          <ToolButton size="xs" className="bg-base-100/90" onClick={() => view(initialView)} title="Restaurar câmera">
            <RotateCcw size={12} />
          </ToolButton>
          {props.onSaveCamera && (
            <ToolButton
              size="xs" className="bg-base-100/90"
              onClick={() => {
                const p = engineRef.current?.getCameraPose();
                if (p) props.onSaveCamera!(p);
              }}
              title="Salvar esta posição de câmera"
            >
              <Save size={12} />
            </ToolButton>
          )}
          {spec.cameras.length > 0 && (
            <ToolSelectBox
              className="h-7 text-xs w-28 bg-base-100/90"
              value=""
              aria-label="Câmeras salvas"
              onChange={(e) => {
                const c = spec.cameras.find((x) => x.id === e.target.value);
                if (c) {
                  engineRef.current?.setCameraPose(c);
                  setOrtho(c.ortho);
                }
              }}
            >
              <option value="">
                Câmeras…
              </option>
              {spec.cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </ToolSelectBox>
          )}
          {studio && (
            <ToolButton size="xs" active={around} className="bg-base-100/90 hover:bg-base-100" onClick={() => setAround(!around)} title="Tela, som, mesa do cronômetro e juízes em volta do palco, como no manual">
              <Armchair size={12} /> Entorno
            </ToolButton>
          )}
          {studio && selection?.length === 1 && spec.objects.some((o) => o.id === selection[0] && !o.kind.startsWith("zone-") && o.kind !== "model") && (
            <ToolButton size="xs" active={open} className="bg-base-100/90 hover:bg-base-100" onClick={() => setOpen(!open)} title="Separa as partes da peça selecionada">
              <Layers size={12} /> {open ? "Montar" : "Ver as partes"}
            </ToolButton>
          )}
          <ToolButton size="xs" active={technical} className="bg-base-100/90" onClick={() => setTechnical(!technical)} title="Modo técnico: volumes de colisão">
            <ScanLine size={12} />
          </ToolButton>
          <ToolSelectBox
            className="h-7 text-xs w-24 bg-base-100/90"
            value={quality}
            aria-label="Qualidade gráfica"
            onChange={(e) => {
              const q = e.target.value as Quality;
              setQuality(q);
              engineRef.current?.setQuality(q);
            }}
          >
            <option value="auto">Auto</option>
            <option value="low">Baixa</option>
            <option value="medium">Média</option>
            <option value="high">Alta</option>
          </ToolSelectBox>
          <ToolButton size="xs" className="bg-base-100/90" onClick={toggleFullscreen} title="Tela cheia">
            <Expand size={12} />
          </ToolButton>
        </div>
      )}
      {!bare && !error && !props.hideHint && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/40 px-2 py-0.5 text-[10px] text-slate-200">
          <Camera size={10} className="mr-1 inline" />
          Arraste para girar · botão direito/2 dedos para mover · roda para zoom
          {lightHelpers ? (
            <>
              {" "}
              · <Lightbulb size={10} className="inline" /> clique nas esferas para editar luzes
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

export type { StageEngine };
