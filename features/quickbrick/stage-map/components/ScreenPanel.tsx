"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Film, Image as ImageIcon, MonitorPlay, Timer, Trash2, Type, Upload, Video } from "lucide-react";
import { ToolCheckbox, ToolSelectBox, ToolSpinner } from "@/components/kit";
import { InlineAlert, ToolButton } from "@robostage/stageui/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import { ColorField, NumField, Section, TextField } from "@/features/quickbrick/shared/components/stage/fields";
import { putBlob, storageEstimate } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { SCREEN_H, SCREEN_W } from "@/features/quickbrick/shared/lib/stage3d/screen";
import { useLocalTime, useStore } from "@/features/quickbrick/stage-map/hooks/store";
import { fmtTime, newScreenClip, SCREEN_IMAGE, SCREEN_LABEL, SCREEN_VIDEO, sceneStart, showDuration, uid } from "@/features/quickbrick/stage-map/lib/model";
import { clipStart } from "@/features/quickbrick/stage-map/lib/screen";
import type { ScreenClip, ScreenKind } from "@/features/quickbrick/stage-map/lib/show-types";

const ICON: Record<ScreenKind, React.ReactNode> = { image: <ImageIcon />, video: <Film />, text: <Type />, countdown: <Timer /> };
const MAX_FILE = 300 * 1024 * 1024;

/** o mesmo quadro que vai para o palco 3D e para o projetor */
function Preview() {
  const { screen } = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const copy = () => {
      ref.current?.getContext("2d")?.drawImage(screen.canvas, 0, 0, SCREEN_W / 2, SCREEN_H / 2);
      setOn(screen.active());
    };
    copy();
    return screen.subscribe(copy);
  }, [screen]);
  return (
    <div className="relative overflow-hidden rounded-lg border border-base-300 bg-black">
      <canvas ref={ref} width={SCREEN_W / 2} height={SCREEN_H / 2} className="block w-full" role="img" aria-label="Prévia do telão" />
      {!on && <p className="absolute inset-0 grid place-items-center px-4 text-center text-xs text-white/75">Nada no telão neste instante</p>}
    </div>
  );
}

/** abre a janela do projetor; serve ao painel e ao modo Apresentar */
export function ProjectorButton({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { screen } = useStore();
  const { addToast } = useToast();
  const open = useSyncExternalStore(screen.onProjector, screen.projecting, () => false);
  return (
    <ToolButton
      variant={onDark ? "ghost" : "primary"}
      className={onDark ? `text-white ${className ?? ""}` : className}
      title="Abre uma janela só com o telão. Arraste para o projetor e use a tela cheia."
      onClick={() => {
        if (!screen.openProjector()) addToast("O navegador bloqueou a janela. Libere pop-ups para este site e tente de novo.");
      }}
    >
      <MonitorPlay size={14} /> {open ? "Projetor aberto" : "Abrir no projetor"}
    </ToolButton>
  );
}

/** lê a duração do vídeo; falha se o navegador não souber tocar o arquivo */
function videoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const safeUrl = new URL(url);
    if (safeUrl.protocol !== "blob:") {
      URL.revokeObjectURL(url);
      reject(new Error("URL inválida"));
      return;
    }
    const end = (fn: () => void) => {
      URL.revokeObjectURL(url);
      fn();
    };
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration) && v.videoWidth > 0) return end(() => resolve(v.duration));
      // gravações do próprio navegador só dizem a duração depois de ir ao fim
      v.ontimeupdate = () => end(() => (Number.isFinite(v.duration) && v.videoWidth > 0 ? resolve(v.duration) : reject(new Error("sem duração"))));
      v.currentTime = 1e7;
    };
    v.onerror = () => end(() => reject(new Error("formato")));
    v.src = safeUrl.href;
  });
}

export function ScreenPanel({ onRecord, recording }: { onRecord: () => void; recording: boolean }) {
  const st = useStore();
  const { doc, docRef, sceneIndex, commit, select, selection } = st;
  const { addToast } = useToast();
  const local = useLocalTime();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const scene = doc.scenes[sceneIndex];
  const total = showDuration(doc);

  const place = (kind: ScreenKind, q: Partial<ScreenClip>) => {
    const d = docRef.current;
    const clip = newScreenClip(scene.id, kind, { t: Math.round(Math.min(local, Math.max(0, scene.duration - 0.5)) * 10) / 10, ...q });
    commit({ ...d, screen: [...d.screen, clip] });
    select({ kind: "screen", id: clip.id, owner: "screen" });
  };
  /** até o fim da cena, com pelo menos 1 s */
  const rest = Math.max(1, Math.round((scene.duration - local) * 10) / 10);

  async function importFile(f: File) {
    const kind: ScreenKind | null = SCREEN_IMAGE.test(f.type) ? "image" : SCREEN_VIDEO.test(f.type) ? "video" : null;
    if (!kind) return addToast("Use imagem PNG, JPG, WebP ou GIF, ou vídeo MP4 ou WebM.");
    if (f.size > MAX_FILE) return addToast("Arquivo grande demais: até 300 MB.");
    setBusy(true);
    try {
      const fileDuration = kind === "video" ? await videoDuration(f) : 0;
      const room = await storageEstimate();
      if (room && room.quota - room.usage < f.size) return addToast("Não há espaço no navegador para este arquivo.");
      const blobKey = uid("tel-");
      await putBlob(blobKey, f);
      const left = Math.max(1, total - sceneStart(doc, sceneIndex) - local);
      place(kind, { name: f.name.replace(/\.[^.]+$/, ""), blobKey, mime: f.type, fileDuration, duration: kind === "video" ? Math.min(fileDuration, left) : rest, fade: kind === "video" ? 0 : 0.4 });
    } catch {
      addToast("O navegador não conseguiu abrir este vídeo. Salve em MP4 (H.264) e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const list = doc.screen.map((c) => ({ c, at: clipStart(doc, c) ?? 0 })).sort((a, b) => a.at - b.at);
  return (
    <div className="flex flex-col gap-3 px-3 pb-3 text-xs">
      <Preview />
      <ProjectorButton className="w-full" />
      <div>
        <p className="mb-1.5 font-bold">Pôr no telão em {fmtTime(local, 1)} da cena {sceneIndex + 1}</p>
        <div className="grid grid-cols-1 gap-1.5">
          <ToolButton disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <ToolSpinner size="xs" /> : <Upload size={14} />} Imagem ou vídeo
          </ToolButton>
          <div className="grid grid-cols-2 gap-1.5">
            <ToolButton onClick={() => place("text", { text: scene.title, duration: Math.min(5, rest) })}><Type size={14} /> Texto</ToolButton>
            <ToolButton onClick={() => place("countdown", { duration: Math.min(10, rest), fade: 0 })}><Timer size={14} /> Contagem</ToolButton>
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="hidden"
          aria-label="Arquivo para o telão"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importFile(f);
            e.target.value = "";
          }}
        />
      </div>
      {list.length > 0 && (
        <ul aria-label="Itens do telão" className="flex flex-col gap-0.5">
          {list.map(({ c, at }) => {
            const on = selection.some((s) => s.kind === "screen" && s.id === c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-base-200 [&_svg]:size-3.5 [&_svg]:shrink-0 ${on ? "bg-primary/10" : ""}`}
                  onClick={() => {
                    st.seekGlobal(at + Math.min(c.fade + 0.05, c.duration / 2));
                    select({ kind: "screen", id: c.id, owner: "screen" });
                  }}
                >
                  {ICON[c.kind]}
                  <span className="min-w-0 flex-1 truncate">{c.kind === "text" ? c.text || "(sem texto)" : c.name}</span>
                  <span className="font-mono text-base-content/60">{fmtTime(at, 1)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-base-300 pt-3">
        <ToolButton className="w-full" disabled={recording || !doc.screen.length} onClick={onRecord} title="Grava a apresentação inteira em tempo real">
          <Video size={14} /> {recording ? "Gravando…" : "Gravar telão e música num vídeo"}
        </ToolButton>
        <p className="mt-1.5 leading-relaxed text-base-content/60">No evento, som e imagem vão juntos num arquivo MP4 único, no pen drive. A gravação leva o tempo da apresentação.</p>
      </div>
    </div>
  );
}

export function ScreenInspector({ id }: { id: string }) {
  const st = useStore();
  const { doc, checkpoint, screen } = st;
  const c = doc.screen.find((x) => x.id === id);
  if (!c) return null;
  const patch = (q: Partial<ScreenClip>, mode: "live" | "commit" = "live") => {
    const next = { ...doc, screen: doc.screen.map((x) => (x.id === id ? { ...x, ...q } : x)) };
    if (mode === "live") st.live(next);
    else st.commit(next);
  };
  const media = c.kind === "image" || c.kind === "video";
  return (
    <Section title={`Telão: ${SCREEN_LABEL[c.kind].toLowerCase()}`}>
      {media && screen.missing(c.blobKey) && <InlineAlert type="warning">O arquivo não está neste navegador. Importe de novo ou abra o projeto exportado com mídia.</InlineAlert>}
      {media && <TextField label="Nome" value={c.name} onFocus={checkpoint} onChange={(v) => patch({ name: v })} />}
      {!media && <TextField label={c.kind === "text" ? "Texto" : "Legenda embaixo do número"} multiline={c.kind === "text"} rows={3} value={c.text} onFocus={checkpoint} onChange={(v) => patch({ text: v })} />}
      <div className="grid grid-cols-2 gap-1.5">
        <NumField label="Entra em" unit="s" digits={2} step={0.1} min={0} value={c.t} onFocus={checkpoint} onChange={(v) => patch({ t: v })} />
        <NumField label="Duração" unit="s" digits={2} step={0.1} min={0.1} value={c.duration} onFocus={checkpoint} onChange={(v) => patch({ duration: v })} />
        <NumField label="Fade" unit="s" digits={1} step={0.1} min={0} max={30} value={c.fade} onFocus={checkpoint} onChange={(v) => patch({ fade: v })} />
        {c.kind === "video" && <NumField label="Começa no ponto" unit="s" digits={1} step={0.1} min={0} max={Math.max(0, c.fileDuration - 0.1)} value={c.offset} onFocus={checkpoint} onChange={(v) => patch({ offset: v })} />}
        {c.kind === "video" && <NumField label="Volume" unit="%" min={0} max={100} value={Math.round(c.volume * 100)} onFocus={checkpoint} onChange={(v) => patch({ volume: v / 100 })} />}
        {!media && <ColorField label="Letras" value={c.color} onFocus={checkpoint} onChange={(v) => patch({ color: v })} />}
        <ColorField label="Fundo" value={c.background} onFocus={checkpoint} onChange={(v) => patch({ background: v })} />
      </div>
      {media && (
        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">Encaixe</span>
          <ToolSelectBox className="h-7 text-xs" value={c.fit} onChange={(e) => patch({ fit: e.target.value as ScreenClip["fit"] }, "commit")}>
            <option value="contain">Mostrar inteira, com fundo dos lados</option>
            <option value="cover">Encher o telão, cortando as sobras</option>
          </ToolSelectBox>
        </label>
      )}
      {c.kind === "video" && (
        <label className="flex cursor-pointer items-center gap-2 text-xs">
          <ToolCheckbox size="xs" checked={c.loop} onChange={(e) => patch({ loop: e.target.checked }, "commit")} />
          Repetir se acabar antes
        </label>
      )}
      <ToolButton variant="ghost" size="xs" className="text-error" onClick={() => st.commit({ ...doc, screen: doc.screen.filter((x) => x.id !== id) })}>
        <Trash2 size={12} /> Tirar do telão
      </ToolButton>
    </Section>
  );
}
