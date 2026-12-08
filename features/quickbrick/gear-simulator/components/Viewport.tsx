"use client";

/**
 * Workspace 3D (React Three Fiber). Carregado dinamicamente, só no navegador.
 * Mundo em milímetros com Z para cima; a malha de cada engrenagem é a mesma
 * usada na exportação STL.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Grid, Line, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { Group, OrthographicCamera as OrthoCam, PerspectiveCamera as PerspCam, Plane, Raycaster, Vector2, Vector3 } from "three";
import { buildGearMesh, geometryKey, toBufferGeometry } from "@/features/quickbrick/gear-simulator/lib/geometry";
import type { ProjectValidation } from "@/features/quickbrick/gear-simulator/lib/graph";
import type { GearDimensions } from "@/features/quickbrick/gear-simulator/lib/math";
import { driverOmega, gearAngle } from "@/features/quickbrick/gear-simulator/lib/simulation";
import type { Gear, GearProject } from "@/features/quickbrick/gear-simulator/types";
import type { SimClock, ToolMode, ViewPreset, ViewSettings } from "../lib/view";

export interface ViewportProps {
  project: GearProject;
  validation: ProjectValidation;
  selectedId: string | null;
  pendingId: string | null;
  tool: ToolMode;
  view: ViewSettings;
  measure: [string, string] | null;
  sim: SimClock;
  playing: boolean;
  /** Assinatura das conexões e da motora (reinicia a simulação quando muda). */
  topology: string;
  playbackRate: number;
  direction: 1 | -1;
  simulating: boolean;
  /** Muda para pedir um novo quadro (passo, reiniciar). */
  frameSignal: number;
  fitSignal: number;
  preset: { view: ViewPreset; n: number };
  dark: boolean;
  onSelect: (id: string | null) => void;
  onPick: (id: string) => void;
  onDrag: (id: string, x: number, y: number, whole: boolean) => void;
  onDragEnd: () => void;
}

/** O que usamos dos controles orbitais do drei. */
type OrbitControlsImpl = { enabled: boolean; target: Vector3; update: () => void };

const DIRS: Record<ViewPreset, [number, number, number]> = {
  iso: [0.9, -1.1, 0.95],
  top: [0, -0.0001, 1],
  front: [0, -1, 0.0001],
  side: [1, 0, 0.0001],
};

function bounds(project: GearProject, dims: Map<string, GearDimensions>) {
  if (!project.gears.length) return { center: new Vector3(0, 0, 0), radius: 60 };
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const g of project.gears) {
    const r = dims.get(g.id)?.tipRadius ?? 10;
    min.min(new Vector3(g.x - r, g.y - r, g.z));
    max.max(new Vector3(g.x + r, g.y + r, g.z + g.thickness));
  }
  const center = min.clone().add(max).multiplyScalar(0.5);
  return { center, radius: Math.max(10, max.clone().sub(min).length() / 2) };
}

function CameraRig({ project, validation, view, fitSignal, preset }: Pick<ViewportProps, "project" | "validation" | "view" | "fitSignal" | "preset">) {
  // Assinaturas só para reagir à troca de câmera/controles; o acesso é por get().
  const cameraId = useThree((s) => s.camera.uuid);
  const hasControls = useThree((s) => !!s.controls);
  const get = useThree((s) => s.get);
  const latest = useRef({ project, dims: validation.dims });
  useLayoutEffect(() => {
    latest.current = { project, dims: validation.dims };
  });

  useEffect(() => {
    const { camera, size, invalidate } = get();
    const controls = get().controls as unknown as OrbitControlsImpl | null;
    const { center, radius } = bounds(latest.current.project, latest.current.dims);
    const dir = new Vector3(...DIRS[preset.view]).normalize();
    camera.up.set(0, 0, 1);
    if ((camera as PerspCam).isPerspectiveCamera) {
      const cam = camera as PerspCam;
      const fov = (cam.fov * Math.PI) / 180;
      const aspect = size.width / Math.max(1, size.height);
      const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect));
      const dist = (radius * 1.25) / Math.sin(fit / 2);
      cam.position.copy(center.clone().add(dir.multiplyScalar(dist)));
      cam.near = Math.max(0.1, dist / 1000);
      cam.far = dist * 50;
    } else {
      const cam = camera as OrthoCam;
      cam.position.copy(center.clone().add(dir.multiplyScalar(radius * 10)));
      cam.zoom = Math.min(size.width, size.height) / (radius * 2.5);
      cam.near = -radius * 100;
      cam.far = radius * 100;
    }
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.copy(center);
      controls.update();
    }
    invalidate();
  }, [get, cameraId, hasControls, fitSignal, preset, view.camera]);
  return null;
}

function SimDriver({ sim, playing, rpm, rate, direction, frameSignal, topology }: { sim: SimClock; playing: boolean; rpm: number; rate: number; direction: 1 | -1; frameSignal: number; topology: string }) {
  const invalidate = useThree((s) => s.invalidate);
  // Mudou a topologia do trem: volta todas as engrenagens à rotação inicial.
  useEffect(() => {
    sim.reset();
    invalidate();
  }, [topology, sim, invalidate]);
  useEffect(() => invalidate(), [frameSignal, invalidate]);
  useFrame((_, dt) => {
    if (playing) sim.advance(driverOmega(rpm, direction) * rate * Math.min(dt, 0.1));
  });
  return null;
}

function circlePoints(r: number, n = 128): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n), 0]);
  return pts;
}

interface GearMeshProps {
  gear: Gear;
  dims: GearDimensions | undefined;
  factor: number;
  sim: SimClock;
  selected: boolean;
  pending: boolean;
  invalid: boolean;
  wireframe: boolean;
  showCircles: boolean;
  resolution: GearProject["fabrication"]["resolution"];
  boreClearance: number;
  dark: boolean;
  onPointerDown: (e: ThreeEvent<PointerEvent>, g: Gear, controls: OrbitControlsImpl | null) => void;
}

const GearMesh = memo(function GearMesh({ gear, dims, factor, sim, selected, pending, invalid, wireframe, showCircles, resolution, boreClearance, dark, onPointerDown }: GearMeshProps) {
  const group = useRef<Group>(null);
  const get = useThree((s) => s.get);
  const key = geometryKey(gear, resolution, boreClearance);
  const geometry = useMemo(() => {
    const res = buildGearMesh(gear, resolution, boreClearance);
    return res.mesh ? toBufferGeometry(res.mesh) : null;
    // só regenera quando os parâmetros geométricos mudam
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  useFrame(() => {
    if (group.current) group.current.rotation.z = gearAngle(gear.rotation, factor, sim.theta());
  });

  const circles = useMemo(() => {
    if (!dims) return null;
    return {
      pitch: circlePoints(dims.pitchDiameter / 2),
      outside: circlePoints(dims.tipRadius),
      root: circlePoints(dims.rootDiameter / 2),
      base: circlePoints(dims.baseDiameter / 2),
    };
  }, [dims]);

  const lineColor = dark ? "#e5e7eb" : "#1f2937";
  const top = gear.thickness + 0.05;
  return (
    <group position={[gear.x, gear.y, gear.z]}>
      <group ref={group} rotation={[0, 0, (gear.rotation * Math.PI) / 180]}>
        {geometry ? (
          <mesh
            geometry={geometry}
            castShadow
            receiveShadow
            onPointerDown={(e) => onPointerDown(e, gear, get().controls as unknown as OrbitControlsImpl | null)}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => (document.body.style.cursor = "")}
          >
            <meshStandardMaterial
              color={gear.color}
              flatShading
              wireframe={wireframe}
              metalness={0.1}
              roughness={0.55}
              emissive={invalid ? "#dc2626" : selected || pending ? gear.color : "#000000"}
              emissiveIntensity={invalid ? 0.45 : selected ? 0.35 : pending ? 0.6 : 0}
            />
          </mesh>
        ) : null}
        {showCircles && dims && <Line points={[[0, 0, top], [dims.pitchDiameter / 2, 0, top]]} color={lineColor} lineWidth={1.5} />}
      </group>
      {showCircles && circles && (
        <group position={[0, 0, top]}>
          <Line points={circles.pitch} color={lineColor} lineWidth={1.2} dashed dashSize={1.5} gapSize={1} />
          <Line points={circles.outside} color="#16a34a" lineWidth={1} transparent opacity={0.8} />
          <Line points={circles.root} color="#dc2626" lineWidth={1} transparent opacity={0.8} />
          <Line points={circles.base} color="#7c3aed" lineWidth={0.8} transparent opacity={0.6} dashed dashSize={0.6} gapSize={0.8} />
        </group>
      )}
    </group>
  );
});

function DragController({ dragRef, onDrag, onDragEnd }: { dragRef: React.MutableRefObject<DragState | null>; onDrag: ViewportProps["onDrag"]; onDragEnd: () => void }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const ray = new Raycaster();
    const ndc = new Vector2();
    const hit = new Vector3();
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
      d.moved = true;
      const { camera, gl } = get();
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(d.plane, hit)) onDrag(d.id, hit.x + d.ox, hit.y + d.oy, e.shiftKey);
    };
    const up = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      const controls = get().controls as unknown as OrbitControlsImpl | null;
      if (controls) controls.enabled = true;
      if (d.moved) onDragEnd();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [get, dragRef, onDrag, onDragEnd]);
  return null;
}

interface DragState {
  id: string;
  plane: Plane;
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  moved: boolean;
}

export default function Viewport(props: ViewportProps) {
  const { project, validation, view, sim, selectedId, pendingId, tool, measure, dark } = props;
  const dragRef = useRef<DragState | null>(null);
  const driver = project.gears.find((g) => g.id === project.driverId);
  const factors = props.simulating ? validation.kinematics.factor : null;

  // Cursor de volta ao normal ao desmontar.
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const hint =
    tool === "mesh" || tool === "shaft"
      ? pendingId
        ? "Agora clique na segunda engrenagem."
        : `Clique na primeira engrenagem (${tool === "mesh" ? "engrenar" : "mesmo eixo"}).`
      : tool === "measure"
        ? "Clique em duas engrenagens para medir a distância entre eixos."
        : null;

  const onGearDown = (e: ThreeEvent<PointerEvent>, g: Gear, controls: OrbitControlsImpl | null) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (tool !== "select") {
      props.onPick(g.id);
      return;
    }
    props.onSelect(g.id);
    // Desliga a órbita antes que os controles tratem o mesmo clique.
    if (controls) controls.enabled = false;
    const plane = new Plane(new Vector3(0, 0, 1), -e.point.z);
    dragRef.current = { id: g.id, plane, ox: g.x - e.point.x, oy: g.y - e.point.y, sx: e.nativeEvent.clientX, sy: e.nativeEvent.clientY, moved: false };
  };

  const gridColors = dark ? { cell: "#374151", section: "#6b7280" } : { cell: "#d1d5db", section: "#9ca3af" };
  const m = measure ? [project.gears.find((g) => g.id === measure[0]), project.gears.find((g) => g.id === measure[1])] : null;
  const top = (g: Gear) => g.z + g.thickness + 0.2;

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop={props.playing ? "always" : "demand"}
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: false }}
        onPointerMissed={(e) => {
          if (e.button === 0 && tool === "select") props.onSelect(null);
        }}
        aria-label="Visualizador 3D das engrenagens"
      >
        {view.camera === "perspective" ? <PerspectiveCamera makeDefault fov={40} up={[0, 0, 1]} position={[150, -180, 160]} /> : <OrthographicCamera makeDefault up={[0, 0, 1]} position={[150, -180, 160]} zoom={3} />}
        <OrbitControls makeDefault enableDamping={false} screenSpacePanning />
        <CameraRig project={project} validation={validation} view={view} fitSignal={props.fitSignal} preset={props.preset} />
        <SimDriver sim={sim} playing={props.playing} rpm={driver?.inputRpm ?? 0} rate={props.playbackRate} direction={props.direction} frameSignal={props.frameSignal} topology={props.topology} />
        <DragController dragRef={dragRef} onDrag={props.onDrag} onDragEnd={props.onDragEnd} />

        <ambientLight intensity={dark ? 0.55 : 0.7} />
        <hemisphereLight args={["#ffffff", dark ? "#1f2937" : "#cbd5e1", 0.6]} />
        <directionalLight position={[120, -160, 260]} intensity={1.4} />
        <directionalLight position={[-160, 120, 80]} intensity={0.45} />

        {view.showGrid && (
          <Grid
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0, -0.01]}
            cellSize={1}
            sectionSize={10}
            cellThickness={0.6}
            sectionThickness={1.1}
            cellColor={gridColors.cell}
            sectionColor={gridColors.section}
            fadeDistance={1200}
            fadeStrength={1.5}
            infiniteGrid
            side={2}
          />
        )}
        {view.showGrid && (
          <group position={[0, 0, 0]}>
            <Line points={[[0, 0, 0], [20, 0, 0]]} color="#dc2626" lineWidth={2} />
            <Line points={[[0, 0, 0], [0, 20, 0]]} color="#16a34a" lineWidth={2} />
          </group>
        )}

        {project.gears.map((g) => (
          <GearMesh
            key={g.id}
            gear={g}
            dims={validation.dims.get(g.id)}
            factor={factors?.get(g.id) ?? 0}
            sim={sim}
            selected={g.id === selectedId}
            pending={g.id === pendingId}
            invalid={validation.invalidGears.has(g.id)}
            wireframe={view.wireframe}
            showCircles={view.showCircles}
            resolution={project.fabrication.resolution}
            boreClearance={project.fabrication.boreClearance}
            dark={dark}
            onPointerDown={onGearDown}
          />
        ))}

        {/* Conexões: verde = válida, vermelho = inválida, tracejado = mesmo eixo */}
        {project.connections.map((c) => {
          const a = project.gears.find((g) => g.id === c.a);
          const b = project.gears.find((g) => g.id === c.b);
          if (!a || !b) return null;
          const ok = validation.byConnection.get(c.id)?.ok;
          const za = top(a) + 0.5;
          const zb = top(b) + 0.5;
          return (
            <Line
              key={c.id}
              points={c.type === "shaft" ? [[a.x, a.y, a.z], [b.x, b.y, zb]] : [[a.x, a.y, za], [b.x, b.y, zb]]}
              color={ok ? "#16a34a" : "#dc2626"}
              lineWidth={2.5}
              dashed={c.type === "shaft" || !ok}
              dashSize={2}
              gapSize={1.5}
            />
          );
        })}

        {m && m[0] && m[1] && (
          <group>
            <Line points={[[m[0].x, m[0].y, Math.max(top(m[0]), top(m[1])) + 3], [m[1].x, m[1].y, Math.max(top(m[0]), top(m[1])) + 3]]} color="#f59e0b" lineWidth={3} />
          </group>
        )}
      </Canvas>
      {hint && <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-md bg-neutral px-3 py-1.5 text-xs font-semibold text-neutral-content shadow">{hint}</div>}
    </div>
  );
}
