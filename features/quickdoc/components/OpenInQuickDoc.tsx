"use client";

/** Atalhos das outras ferramentas: criam um documento novo, já preenchido, e abrem. */
import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { ToolButton, useToast } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";

const RobotShot = dynamic(() => import("./SceneShot").then((m) => m.RobotShot), { ssr: false });
const ArenaShot = dynamic(() => import("./SceneShot").then((m) => m.ArenaShot), { ssr: false });
const lib = () => import("@/features/quickdoc/lib/open");
type Lib = Awaited<ReturnType<typeof lib>>;

export function useOpenInQuickDoc() {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);
  const open = async (make: (m: Lib) => string | null | Promise<string | null>) => {
    setBusy(true);
    const href = await lib().then(make).catch(() => null);
    if (href) return router.push(href);
    setBusy(false);
    addToast("Não foi possível criar o documento neste navegador.", "error");
  };
  return { busy, setBusy, open };
}

export function OpenInQuickDoc({ make, children, size, className }: { make: (m: Lib) => string | null | Promise<string | null>; children: ReactNode; size?: "xs"; className?: string }) {
  const { busy, open } = useOpenInQuickDoc();
  return (
    <ToolButton size={size} className={className} disabled={busy} icon={busy ? <ToolSpinner size="xs" /> : <ClipboardList />} onClick={() => void open(make)}>
      {children}
    </ToolButton>
  );
}

/** Ficha técnica do robô, com a foto do modelo 3D. */
export function RobotSheetButton({ robot, before }: { robot: RobotSpec; /** grava o robô antes de sair da página */ before?: () => Promise<unknown> }) {
  const { busy, setBusy, open } = useOpenInQuickDoc();
  const [shot, setShot] = useState(false);
  return (
    <>
      <ToolButton
        size="xs"
        disabled={busy}
        icon={busy ? <ToolSpinner size="xs" /> : <ClipboardList />}
        onClick={() => {
          setBusy(true);
          setShot(true);
        }}
      >
        Ficha técnica
      </ToolButton>
      {shot && (
        <RobotShot
          robot={robot}
          onDone={(photo) =>
            void open(async (m) => {
              setShot(false);
              await before?.();
              return m.openRobotSheet(robot, photo ? await m.savePhoto(photo, `${robot.name}, no modelo 3D`) : undefined);
            })
          }
        />
      )}
    </>
  );
}

/** Tira a foto da arena e abre o registro de rodada. Monte só quando a pessoa pedir. */
export function ArenaRoundOpener({ arena, onFail }: { arena: Project; onFail: () => void }) {
  const { open } = useOpenInQuickDoc();
  return (
    <ArenaShot
      arena={arena}
      onDone={(photo) => void open(async (m) => m.openArenaRound(arena, photo ? await m.savePhoto(photo, `${arena.name}, no modelo 3D`) : undefined)).finally(onFail)}
    />
  );
}
