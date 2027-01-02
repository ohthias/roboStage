"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Bot, ClipboardList, ExternalLink, FileText, Flag, NotebookPen } from "lucide-react";
import { InlineAlert, ListItem, ToolButton, ToolDialog, ToolSwitch } from "@robostage/stageui";
import { ToolSelectBox, ToolSpinner, toolButton } from "@/components/kit";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { Sent, SimDoc, SimParcel } from "@/features/quickdoc/lib/open";
import type { DocImage } from "@/features/quickdoc/types";

const ArenaShot = dynamic(() => import("@/features/quickdoc/components/SceneShot").then((m) => m.ArenaShot), { ssr: false });
/** todos os modelos do QuickDoc vêm junto: só quando a pessoa pede */
const quickdoc = () => import("@/features/quickdoc/lib/open");
type Lib = Awaited<ReturnType<typeof quickdoc>>;

const KINDS: { id: SimDoc; icon: React.ReactNode; title: string; text: string; photo: boolean }[] = [
  { id: "round", icon: <Flag />, title: "Registro de rodada", text: "Pontos, tempo, vítimas e cada falha desta rodada", photo: true },
  { id: "diary", icon: <NotebookPen />, title: "Diário do programa", text: "O código, as tarefas e as últimas rodadas nesta pista", photo: true },
  { id: "report", icon: <FileText />, title: "Relatório de Evolução", text: "O código entra em “Código novo”, e as tarefas em “Algoritmos”", photo: false },
  { id: "robot", icon: <Bot />, title: "Ficha técnica do robô", text: "Medidas, sensores e componentes", photo: false },
];

/** Leva o que está no Simulador para um documento novo ou para um que a equipe já começou. */
export default function SendDialog({ open, onClose, first, arena, parcel }: { open: boolean; onClose: () => void; /** documento que vem escolhido */ first: SimDoc; arena: Project; /** o que levar, lido na hora */ parcel: () => SimParcel }) {
  return (
    <ToolDialog open={open} onClose={onClose} size="md" icon={<ClipboardList />} title="Levar para o QuickDoc" description="O documento fica neste navegador, pronto para completar e exportar em PDF.">
      {open && <Form key={first} first={first} arena={arena} parcel={parcel} onClose={onClose} />}
    </ToolDialog>
  );
}

function Form({ first, arena, parcel, onClose }: { first: SimDoc; arena: Project; parcel: () => SimParcel; onClose: () => void }) {
  const [what] = useState(parcel);
  const [kind, setKind] = useState<SimDoc>(first === "round" && !what.round ? "diary" : first);
  const [lib, setLib] = useState<Lib | null>(null);
  const [target, setTarget] = useState("");
  const [photo, setPhoto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [sent, setSent] = useState<Sent | "failed" | null>(null);
  useEffect(() => {
    quickdoc().then(setLib, () => setSent("failed"));
  }, []);
  const docs = lib?.docsFor(kind) ?? [];
  const wants = KINDS.find((k) => k.id === kind)!.photo && photo;
  const save = (image?: DocImage, id = target || null, replace = false) => {
    setSent(lib?.sendFromSim(kind, what, id, image, replace) ?? "failed");
    setBusy(false);
  };
  async function shot(blob: Blob | null) {
    setShooting(false);
    save(blob ? await lib?.savePhoto(blob, `${arena.name}, no simulador`) : undefined);
  }

  if (sent && sent !== "failed")
    return (
      <div className="flex flex-col gap-3 pb-3">
        <div role="status">
          <InlineAlert type="success" title={`${sent.title}: pronto`}>
            {sent.filled.length ? `Preenchido: ${sent.filled.join(", ")}.` : "Nada mudou: tudo já estava no documento."}
          </InlineAlert>
        </div>
        {sent.kept.length > 0 && (
          <InlineAlert
            type="info"
            action={
              <ToolButton size="xs" onClick={() => save(undefined, sent.id, true)}>
                Trocar também
              </ToolButton>
            }
          >
            {`Já tinham resposta e ficaram como estavam: ${sent.kept.join(", ")}.`}
          </InlineAlert>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <ToolButton onClick={onClose}>Continuar programando</ToolButton>
          <Link href={sent.href} target="_blank" className={toolButton({ variant: "primary" })}>
            <ExternalLink /> Abrir o documento
          </Link>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-3 pb-3">
      {shooting && <ArenaShot arena={arena} onDone={(b) => void shot(b)} />}
      <div role="group" aria-label="O que levar" className="flex flex-col gap-1">
        {KINDS.map((k) =>
          k.id === "round" && !what.round ? (
            <p key={k.id} className="flex items-center gap-3 rounded-md px-2.5 py-2 text-base-content/60 [&>svg]:size-4">
              {k.icon} Registro de rodada: disponível quando uma rodada terminar.
            </p>
          ) : (
            <ListItem
              key={k.id}
              leading={k.icon}
              title={k.title}
              description={k.text}
              selected={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setTarget("");
              }}
            />
          ),
        )}
      </div>
      <label className="flex flex-col gap-1 text-xs font-semibold text-base-content/70">
        Onde guardar
        <ToolSelectBox value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Documento novo</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>{`Completar: ${d.name}`}</option>
          ))}
        </ToolSelectBox>
      </label>
      {KINDS.find((k) => k.id === kind)!.photo && <ToolSwitch label="Incluir a foto da pista em 3D" checked={photo} onChange={setPhoto} />}
      {sent === "failed" && <InlineAlert type="error">Não foi possível guardar. O navegador pode estar sem espaço ou bloqueando o armazenamento.</InlineAlert>}
      <div className="flex justify-end gap-2">
        <ToolButton onClick={onClose}>Cancelar</ToolButton>
        <ToolButton
          variant="primary"
          disabled={busy || !lib}
          icon={busy ? <ToolSpinner size="xs" /> : undefined}
          onClick={() => {
            setBusy(true);
            setSent(null);
            if (wants) setShooting(true);
            else save();
          }}
        >
          {busy ? "Preparando" : target ? "Completar documento" : "Criar documento"}
        </ToolButton>
      </div>
    </div>
  );
}
