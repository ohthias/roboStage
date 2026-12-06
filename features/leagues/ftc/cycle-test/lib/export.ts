/**
 * Cycle Test — exportação (CSV das tentativas, JSON das sessões) e o
 * resumo para impressão. Funções puras que devolvem texto; quem baixa ou
 * abre a janela é o componente.
 */
import type { CycleSession } from "../types";
import { formatDuration, formatNumber, formatPercent, modeSummary, reasonLabel, testTypeLabel } from "./presets";
import { FILE_KIND, FILE_VERSION } from "./schema";
import { attemptDeltas, isGoalMet, sessionInsights, sessionStats } from "./stats";

const STATUS_LABEL = { success: "sucesso", failure: "falha", incomplete: "incompleta" } as const;

function csvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  const s = String(value);
  // Evita fórmula ao abrir na planilha (=, +, -, @) e escapa aspas/separador.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const decimal = (ms: number) => (ms / 1000).toFixed(3).replace(".", ",");

/**
 * Uma linha por tentativa. Separador `;` e vírgula decimal (abre direto no
 * Excel/LibreOffice em português); `duracao_ms` fica inteiro para quem
 * prefere processar.
 */
export function attemptsToCsv(sessions: readonly CycleSession[]): string {
  const header = ["sessao", "data", "tipo", "tentativa", "status", "duracao_ms", "duracao_s", "dif_ultimo_sucesso_s", "meta_s", "meta_atingida", "motivo", "observacao", "piloto", "versao"];
  const rows = [header.join(";")];
  for (const s of sessions) {
    const deltas = attemptDeltas(s.attempts);
    s.attempts.forEach((a, i) => {
      const delta = deltas.get(a.id)?.delta;
      rows.push(
        [
          csvCell(s.name),
          csvCell(s.startedAt.slice(0, 19).replace("T", " ")),
          csvCell(testTypeLabel(s.config.type)),
          i + 1,
          STATUS_LABEL[a.status],
          a.durationMs,
          decimal(a.durationMs),
          delta == null ? "" : decimal(delta),
          s.config.targetMs == null ? "" : decimal(s.config.targetMs),
          s.config.targetMs == null ? "" : isGoalMet(a, s.config.targetMs) ? "sim" : "nao",
          csvCell(reasonLabel(a.reason)),
          csvCell(a.note),
          csvCell(s.config.pilot),
          csvCell(s.config.robotVersion),
        ].join(";"),
      );
    });
  }
  return `﻿${rows.join("\r\n")}\r\n`;
}

export function sessionsToJson(sessions: readonly CycleSession[]): string {
  return JSON.stringify({ kind: FILE_KIND, version: FILE_VERSION, exportedAt: new Date().toISOString(), sessions }, null, 2);
}

export function fileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "cycle-test"
  );
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Página HTML autônoma (sem scripts externos) com o resumo da sessão para imprimir. */
export function printableSummary(session: CycleSession): string {
  const st = sessionStats(session);
  const insights = sessionInsights(session, st);
  const c = session.config;
  const date = new Date(session.startedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const kv: [string, string][] = [
    ["Tentativas", String(st.total)],
    ["Sucessos", String(st.successes)],
    ["Falhas", String(st.failures)],
    ...(st.incomplete ? ([["Incompletas", String(st.incomplete)]] as [string, string][]) : []),
    ["Taxa de sucesso", formatPercent(st.successRate)],
    ["Tempo médio (sucessos)", formatDuration(st.mean)],
    ["Mediana", formatDuration(st.median)],
    ["Melhor tempo", formatDuration(st.best)],
    ["Pior tempo (sucessos)", formatDuration(st.worst)],
    ["Desvio-padrão", formatDuration(st.stdDev)],
    ["Tempo total ativo", formatDuration(st.activeMs)],
    ["Ciclos por minuto", formatNumber(st.perMinute, 2)],
    ...(st.goalsMet != null ? ([["Metas atingidas", `${st.goalsMet}`]] as [string, string][]) : []),
  ];
  const meta = [
    testTypeLabel(c.type),
    modeSummary(c),
    c.targetMs != null ? `Meta ${formatDuration(c.targetMs)}` : null,
    c.pilot ? `Piloto: ${c.pilot}` : null,
    c.robotVersion ? `Versão: ${c.robotVersion}` : null,
  ].filter(Boolean) as string[];
  const rows = session.attempts
    .map((a, i) => {
      const goal = isGoalMet(a, c.targetMs) ? " ✓ meta" : "";
      const best = a.id === st.bestAttemptId ? " ★" : "";
      return `<tr><td>${i + 1}</td><td>${esc(formatDuration(a.durationMs))}${best}</td><td>${STATUS_LABEL[a.status]}${goal}</td><td>${esc(reasonLabel(a.reason) ?? "")}</td><td>${esc(a.note ?? "")}</td></tr>`;
    })
    .join("");
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(session.name)} · Cycle Test</title>
<style>
body{font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#121212;margin:24px}
h1{font-size:20px;margin:0}p.meta{color:#555;margin:4px 0 16px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:16px}
.grid div{border:1px solid #ccc;border-radius:6px;padding:6px 8px}.grid b{display:block;font-size:15px;font-variant-numeric:tabular-nums}
.grid span{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#666}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left;font-variant-numeric:tabular-nums}
th{font-size:10px;text-transform:uppercase;color:#666}ul{padding-left:18px}footer{margin-top:16px;color:#777;font-size:11px}
</style></head><body>
<h1>${esc(session.name)}</h1>
<p class="meta">${esc(date)} · ${esc(meta.join(" · "))}</p>
<div class="grid">${kv.map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("")}</div>
${insights.length ? `<h2 style="font-size:14px">Observações</h2><ul>${insights.map((i) => `<li>${esc(i.text)}</li>`).join("")}</ul>` : ""}
${c.notes ? `<p><b>Observações da sessão:</b> ${esc(c.notes)}</p>` : ""}
<h2 style="font-size:14px">Tentativas</h2>
<table><thead><tr><th>#</th><th>Duração</th><th>Status</th><th>Motivo</th><th>Observação</th></tr></thead><tbody>${rows}</tbody></table>
<footer>RoboStage · Cycle Test — cada ciclo conta, cada segundo importa.</footer>
</body></html>`;
}
