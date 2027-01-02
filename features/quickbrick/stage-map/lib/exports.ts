/** exportações do StageMotion: JSON versionado, PDFs, PNGs e vídeo da simulação */
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { blobToBase64, getBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { ALERT_LABEL, SAFETY_DISCLAIMER, type SpatialAlert } from "@/features/quickbrick/stage-map/lib/collision";
import { trackStats } from "@/features/quickbrick/stage-map/lib/interp";
import {
  ACTION_LABEL,
  CUE_KIND_LABEL,
  fmtClock,
  fmtTime,
  INTERP_LABEL,
  MOTION_MODE_LABEL,
  PARTICIPANT_KIND_LABEL,
  REHEARSAL_STATUS_LABEL,
  SCREEN_LABEL, SCRIPT_KIND_LABEL,
  sceneStart,
  showDuration,
  STATUS_LABEL,
  TRANSITION_LABEL,
} from "@/features/quickbrick/stage-map/lib/model";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { obrRules } from "./rules";
import { slugify, svgToCanvas } from "@/features/quickbrick/shared/lib/stage-core/raster";

export async function exportShowJson(doc: ShowDoc, embedMedia: boolean) {
  let out: ShowDoc = { ...doc, updatedAt: new Date().toISOString() };
  if (embedMedia) {
    const audio = await Promise.all(doc.audio.map(async (a) => ({ ...a, data: (await getBlob(a.blobKey).then((b) => (b ? blobToBase64(b) : undefined))) ?? a.data })));
    const assets = await Promise.all(doc.stage.snapshot.assets.map(async (a) => ({ ...a, data: (await getBlob(a.blobKey).then((b) => (b ? blobToBase64(b) : undefined))) ?? a.data })));
    const embed = async <T extends { blobKey: string; data?: string }>(m: T): Promise<T> => ({ ...m, data: (await getBlob(m.blobKey).then((b) => (b ? blobToBase64(b) : undefined))) ?? m.data });
    const screen = await Promise.all(doc.screen.map((c) => (c.blobKey ? embed(c) : c)));
    const still = doc.stage.snapshot.screenImage;
    out = { ...out, audio, screen, stage: { ...out.stage, snapshot: { ...out.stage.snapshot, assets, ...(still ? { screenImage: await embed(still) } : {}) } } };
  }
  download(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }), `${slugify(doc.title, "apresentacao")}.apresentacao.json`);
}

export type PdfKind = "script" | "storyboard" | "technical" | "maps" | "schedule" | "cues" | "choreo" | "alerts" | "rehearsals";

export const PDF_LABEL: Record<PdfKind, string> = {
  script: "Roteiro completo",
  storyboard: "Storyboard",
  technical: "Roteiro técnico",
  maps: "Mapa de trajetória por cena",
  schedule: "Cronograma de ações",
  cues: "Lista de cues",
  choreo: "Coreografia individual por participante",
  alerts: "Relatório de alertas",
  rehearsals: "Planejamento de ensaios",
};

export async function exportPdf(kind: PdfKind, doc: ShowDoc, alerts: SpatialAlert[], sceneSvg: (i: number) => SVGSVGElement | null) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const landscape = kind === "maps" || kind === "storyboard" || kind === "schedule";
  const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const head = { fillColor: [30, 41, 59] as [number, number, number] };
  const lastY = () => (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 24;
  const who = (id: string | null) => doc.participants.find((p) => p.id === id)?.name ?? "";
  const title = (sub: string) => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.text(doc.title, 12, 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(`${sub} · ${doc.scenes.length} cenas · ${fmtClock(showDuration(doc))} · ${new Date().toLocaleDateString("pt-BR")} · QuickBrick Studio — StageMotion`, 12, 20);
  };
  const ensure = (y: number, need: number) => {
    if (y + need > ph - 12) {
      pdf.addPage();
      return 16;
    }
    return y;
  };
  const sceneImage = async (i: number, max = 1400) => {
    const svg = sceneSvg(i);
    if (!svg) return null;
    const c = await svgToCanvas(svg, max);
    return { url: c.toDataURL("image/png"), ratio: c.width / c.height };
  };

  title(PDF_LABEL[kind]);

  if (kind === "script") {
    let y = 28;
    if (doc.synopsis) {
      pdf.setFontSize(10);
      const lines = pdf.splitTextToSize(doc.synopsis, pw - 24);
      pdf.text(lines, 12, y);
      y += lines.length * 4.5 + 4;
    }
    doc.scenes.forEach((s, i) => {
      autoTable(pdf, {
        startY: ensure(i ? lastY() + 8 : y, 30),
        head: [[{ content: `Cena ${i + 1} — ${s.title} (${fmtClock(s.duration)})`, colSpan: 3 }]],
        body: [
          ...(s.description ? [[{ content: s.description, colSpan: 3, styles: { fontStyle: "italic" as const } }]] : []),
          ...doc.script
            .filter((x) => x.sceneId === s.id)
            .sort((a, b) => a.t - b.t)
            .map((x) => [fmtTime(x.t, 1), who(x.participantId) || SCRIPT_KIND_LABEL[x.kind], x.kind === "line" || x.kind === "narration" ? x.text : `(${SCRIPT_KIND_LABEL[x.kind]}) ${x.text}`]),
        ],
        styles: { fontSize: 9, cellPadding: 1.5 },
        columnStyles: { 0: { cellWidth: 16 }, 1: { cellWidth: 36, fontStyle: "bold" } },
        headStyles: head,
      });
    });
  }

  if (kind === "storyboard") {
    const cols = 3;
    const gap = 6;
    const cw = (pw - 24 - gap * (cols - 1)) / cols;
    let y = 26;
    for (let i = 0; i < doc.scenes.length; i++) {
      const s = doc.scenes[i];
      const col = i % cols;
      if (col === 0 && i > 0) y += cw * 0.62 + 30;
      if (y + cw * 0.62 + 26 > ph - 8) {
        pdf.addPage();
        y = 14;
      }
      const x = 12 + col * (cw + gap);
      const img = await sceneImage(i, 700);
      const ih = cw * 0.62;
      if (img) {
        const iw = Math.min(cw, ih * img.ratio);
        pdf.addImage(img.url, "PNG", x + (cw - iw) / 2, y, iw, iw / img.ratio);
      }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.text(`${i + 1}. ${s.title}  ·  ${fmtClock(s.duration)}`, x, y + ih + 4);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.text(`${STATUS_LABEL[s.status]} · ${TRANSITION_LABEL[s.transition.kind]}`, x, y + ih + 8);
      pdf.text(pdf.splitTextToSize(s.description || "", cw).slice(0, 3), x, y + ih + 12);
    }
  }

  if (kind === "technical") {
    doc.scenes.forEach((s, i) => {
      const rows: string[][] = [];
      for (const a of [...s.actions].sort((p, q) => p.t - q.t))
        rows.push([fmtTime(a.t, 1), `${a.duration.toFixed(1)} s`, who(a.participantId), `${a.label}${Object.keys(a.params).length ? ` (${Object.entries(a.params).map(([k, v]) => `${k}: ${v}`).join(", ")})` : ""}`, [a.sensors && `sensores: ${a.sensors}`, a.codeRef && `código: ${a.codeRef}`, a.programmingNotes].filter(Boolean).join(" · ")]);
      for (const c of doc.cues.filter((x) => x.sceneId === s.id)) rows.push([fmtTime(c.t, 1), "cue", c.owner, `${c.code} ${c.description}`, c.conditional ? `condicional: ${c.condition}` : CUE_KIND_LABEL[c.kind]]);
      for (const c of doc.screen.filter((x) => x.sceneId === s.id)) rows.push([fmtTime(c.t, 1), `${c.duration.toFixed(1)} s`, "Telão", `${SCREEN_LABEL[c.kind]}: ${c.kind === "text" ? c.text : c.name}`, ""]);
      for (const k of s.lightKeys) rows.push([fmtTime(k.t, 1), "luz", "", `${doc.stage.snapshot.lights.find((l) => l.id === k.lightId)?.name ?? "Luz"} → ${k.intensity.toFixed(1)} ${k.color}`, INTERP_LABEL[k.interp]]);
      for (const k of s.cameraCuts) rows.push([fmtTime(k.t, 1), "câmera", "", k.camera.startsWith("follow:") ? `Seguir ${who(k.camera.slice(7))}` : k.camera, ""]);
      for (const x of doc.script.filter((x) => x.sceneId === s.id && ["technical", "stage-direction", "sfx", "entrance", "exit", "movement"].includes(x.kind))) rows.push([fmtTime(x.t, 1), SCRIPT_KIND_LABEL[x.kind], who(x.participantId), x.text, ""]);
      rows.sort((a, b) => a[0].localeCompare(b[0]));
      autoTable(pdf, {
        startY: ensure(i ? lastY() + 8 : 26, 30),
        head: [[{ content: `Cena ${i + 1} — ${s.title} · início ${fmtClock(sceneStart(doc, i))} · ${fmtClock(s.duration)}${s.technicalNotes ? ` · ${s.technicalNotes}` : ""}`, colSpan: 5 }], ["Tempo", "Duração", "Responsável", "O quê", "Notas"]],
        body: rows.length ? rows : [["—", "", "", "Sem ações técnicas", ""]],
        styles: { fontSize: 8, cellPadding: 1.2 },
        columnStyles: { 0: { cellWidth: 14 }, 1: { cellWidth: 16 }, 2: { cellWidth: 28 } },
        headStyles: head,
      });
    });
  }

  if (kind === "maps") {
    for (let i = 0; i < doc.scenes.length; i++) {
      if (i > 0) pdf.addPage();
      const s = doc.scenes[i];
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text(`Cena ${i + 1} — ${s.title} (${fmtClock(s.duration)})`, 12, i ? 14 : 28);
      const img = await sceneImage(i, 1800);
      const top = i ? 18 : 32;
      const ih = ph - top - 10;
      if (img) pdf.addImage(img.url, "PNG", 12, top, ih * img.ratio, ih);
      const x = 12 + ih * (img?.ratio ?? 1) + 6;
      autoTable(pdf, {
        startY: top,
        margin: { left: x },
        head: [["Participante", "Percurso", "Tempo", "Vel. média"]],
        body: doc.participants
          .filter((p) => (s.tracks[p.id]?.keyframes.length ?? 0) > 0)
          .map((p) => {
            const st = trackStats(s.tracks[p.id].keyframes);
            return [`${p.code} ${p.name}`, `${(st.length / 1000).toFixed(2)} m`, `${st.duration.toFixed(1)} s`, `${Math.round(st.avgSpeed)} mm/s`];
          }),
        styles: { fontSize: 8 },
        headStyles: head,
      });
    }
  }

  if (kind === "schedule") {
    const rows = doc.scenes.flatMap((s, i) => s.actions.map((a) => ({ g: sceneStart(doc, i) + a.t, row: [fmtTime(sceneStart(doc, i) + a.t, 1), `${i + 1}. ${s.title}`, fmtTime(a.t, 1), `${a.duration.toFixed(1)} s`, who(a.participantId), ACTION_LABEL[a.kind], a.label, a.description, a.codeRef] })));
    autoTable(pdf, {
      startY: 26,
      head: [["Global", "Cena", "Na cena", "Duração", "Responsável", "Tipo", "Ação", "Descrição", "Código"]],
      body: rows.sort((a, b) => a.g - b.g).map((r) => r.row),
      styles: { fontSize: 8 },
      headStyles: head,
    });
  }

  if (kind === "cues") {
    const rows = doc.cues
      .map((c) => {
        const si = doc.scenes.findIndex((s) => s.id === c.sceneId);
        return { g: sceneStart(doc, si) + c.t, row: [c.code, fmtTime(sceneStart(doc, si) + c.t, 1), `${si + 1}. ${doc.scenes[si].title}`, CUE_KIND_LABEL[c.kind], c.description, c.owner, c.conditional ? `Sim: ${c.condition}` : "Não", c.dependsOn.map((d) => doc.cues.find((x) => x.id === d)?.code).filter(Boolean).join(", ")] };
      })
      .sort((a, b) => a.g - b.g);
    autoTable(pdf, { startY: 26, head: [["Cue", "Tempo", "Cena", "Tipo", "Descrição", "Responsável", "Condicional", "Depende de"]], body: rows.map((r) => r.row), styles: { fontSize: 8 }, headStyles: head });
  }

  if (kind === "choreo") {
    doc.participants.forEach((p, pi) => {
      if (pi > 0) pdf.addPage();
      const y0 = pi ? 14 : 28;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text(`${p.code} · ${p.name}`, 12, y0);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.5);
      pdf.text(`${PARTICIPANT_KIND_LABEL[p.kind]} · ${p.w} × ${p.d} × ${p.h} mm · ${MOTION_MODE_LABEL[p.motion.mode]} · vel. máx. ${p.motion.maxSpeed} mm/s`, 12, y0 + 5);
      const body: string[][] = [];
      doc.scenes.forEach((s, i) => {
        const kfs = s.tracks[p.id]?.keyframes ?? [];
        kfs.forEach((k, j) => body.push([`${i + 1}. ${s.title}`, `${j + 1}`, fmtTime(k.t, 1), `${Math.round(k.x)}, ${Math.round(k.y)}`, `${Math.round(k.angle)}°`, k.visible ? INTERP_LABEL[k.interp] : "fora de cena", [k.stop ? "parada" : "", k.state].filter(Boolean).join(" · ")]));
        for (const a of s.actions.filter((x) => x.participantId === p.id)) body.push([`${i + 1}. ${s.title}`, "ação", fmtTime(a.t, 1), "", "", a.label, a.description]);
        for (const x of doc.script.filter((x) => x.sceneId === s.id && x.participantId === p.id)) body.push([`${i + 1}. ${s.title}`, "fala", fmtTime(x.t, 1), "", "", SCRIPT_KIND_LABEL[x.kind], x.text]);
      });
      autoTable(pdf, { startY: y0 + 9, head: [["Cena", "#", "Tempo", "Posição (mm)", "Orient.", "Movimento", "Notas"]], body: body.length ? body : [["—", "", "", "", "", "Sem coreografia", ""]], styles: { fontSize: 8 }, headStyles: head });
    });
  }

  if (kind === "alerts") {
    pdf.setFontSize(8.5);
    pdf.text(pdf.splitTextToSize(SAFETY_DISCLAIMER, pw - 24), 12, 27);
    const rules = obrRules(doc);
    autoTable(pdf, {
      startY: 36,
      head: [["Regras OBR Artística 2026", "Ocorrência"]],
      body: rules.length ? rules.map((r) => [r.level === "error" ? "Erro" : r.level === "warn" ? "Atenção" : "Info", `${r.title}. ${r.detail}`]) : [["—", "Nenhum problema nas regras verificadas"]],
      styles: { fontSize: 7.5 },
      columnStyles: { 0: { cellWidth: 40 } },
      headStyles: head,
    });
    autoTable(pdf, {
      startY: lastY() + 6,
      head: [["Tipo", "Cena", "Tempo", "Participantes", "Ocorrência", "Local (mm)"]],
      body: alerts.map((a) => [ALERT_LABEL[a.cls], `${a.sceneIndex + 1}`, fmtTime(a.t, 1), a.participants.map((id) => who(id)).join(" × "), `${a.title}. ${a.detail}`, `${Math.round(a.at.x)}, ${Math.round(a.at.y)}`]),
      styles: { fontSize: 7.5 },
      headStyles: head,
    });
  }

  if (kind === "rehearsals") {
    autoTable(pdf, {
      startY: 26,
      head: [["Data", "Status", "Planejado", "Observado", "Cenas", "Problemas", "Ajustes", "Observações"]],
      body: doc.rehearsals.map((r) => [new Date(r.date + "T12:00").toLocaleDateString("pt-BR"), REHEARSAL_STATUS_LABEL[r.status], fmtClock(r.plannedDuration), fmtClock(r.observedDuration), String(r.sceneIds.length), r.problems, r.adjustments, r.notes]),
      styles: { fontSize: 8 },
      headStyles: head,
    });
    autoTable(pdf, {
      startY: lastY() + 8,
      head: [["Cena", "Planejado", ...doc.rehearsals.map((r) => new Date(r.date + "T12:00").toLocaleDateString("pt-BR"))]],
      body: doc.scenes.map((s) => [s.title, `${s.duration.toFixed(1)} s`, ...doc.rehearsals.map((r) => (r.sceneTimes[s.id] ? `${r.sceneTimes[s.id].toFixed(1)} s` : "—"))]),
      styles: { fontSize: 8 },
      headStyles: head,
    });
  }

  pdf.save(`${slugify(doc.title, "apresentacao")}-${slugify(PDF_LABEL[kind])}.pdf`);
}

export async function exportScenePng(svg: SVGSVGElement, doc: ShowDoc, label: string) {
  const c = await svgToCanvas(svg, 2400);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (blob) download(blob, `${slugify(doc.title, "apresentacao")}-${slugify(label)}.png`);
}

/** grava a simulação (canvas 3D + áudio) com MediaRecorder, quando o navegador suporta */
/** o vídeo do telão prefere MP4, que é o formato pedido para o pen drive */
export function screenVideoType(): string | null {
  if (!videoSupport()) return null;
  for (const t of ["video/mp4;codecs=avc1.4d401f,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return videoSupport();
}

export function videoSupport(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  for (const t of ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}
