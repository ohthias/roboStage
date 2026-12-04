/**
 * Ponte QuickScout → Estratégia da Aliança (/ftc/quickbrick/alliance-strategy;
 * a rota antiga /ftc/estrategia redireciona com os mesmos parâmetros). Os
 * dados viajam na URL (nada de conta ou storage compartilhado): partida,
 * aliança, equipes e, quando houver, a projeção estatística do adversário.
 */
import { z } from "zod";

export const ALLIANCE_STRATEGY_PATH = "/ftc/quickbrick/alliance-strategy";
export const TELEOP_PATH = ALLIANCE_STRATEGY_PATH;

export type TeleopPrefill = {
  season?: number;
  event?: string;
  match?: string;
  alliance?: "red" | "blue";
  /** Nossa equipe primeiro, depois o parceiro. */
  teams?: number[];
  opponents?: number[];
  /** Projeção do adversário (pts), calculada pelo QuickScout. */
  opponentProjection?: number;
};

export function teleopUrl(p: TeleopPrefill): string {
  const q = new URLSearchParams({ from: "quickscout" });
  if (p.season) q.set("season", String(p.season));
  if (p.event) q.set("event", p.event);
  if (p.match) q.set("match", p.match);
  if (p.alliance) q.set("alliance", p.alliance);
  if (p.teams?.length) q.set("teams", p.teams.slice(0, 3).join(","));
  if (p.opponents?.length) q.set("opponents", p.opponents.slice(0, 3).join(","));
  if (p.opponentProjection !== undefined && Number.isFinite(p.opponentProjection)) q.set("oppProj", String(Math.round(p.opponentProjection)));
  return `${TELEOP_PATH}?${q}`;
}

const teamList = z
  .string()
  .transform((s) => s.split(",").map((x) => Number(x.trim())))
  .pipe(z.array(z.number().int().min(1).max(99999)).max(3));

const prefillSchema = z.object({
  from: z.literal("quickscout"),
  season: z.coerce.number().int().min(2019).max(2100).optional(),
  event: z.string().regex(/^[A-Za-z0-9]{3,20}$/).optional(),
  match: z.string().regex(/^[A-Za-z0-9-]{1,10}$/).optional(),
  alliance: z.enum(["red", "blue"]).optional(),
  teams: teamList.optional(),
  opponents: teamList.optional(),
  oppProj: z.coerce.number().min(0).max(2000).optional(),
});

/** Lê os parâmetros na Estratégia da Aliança; qualquer coisa inválida é ignorada. */
export function parseTeleopPrefill(params: URLSearchParams): TeleopPrefill | null {
  const raw = Object.fromEntries(params.entries());
  const r = prefillSchema.safeParse(raw);
  if (!r.success) return null;
  const d = r.data;
  return {
    season: d.season,
    event: d.event?.toUpperCase(),
    match: d.match?.toUpperCase(),
    alliance: d.alliance,
    teams: d.teams,
    opponents: d.opponents,
    opponentProjection: d.oppProj,
  };
}
