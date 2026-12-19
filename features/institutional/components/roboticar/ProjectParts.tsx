import { ArrowUpRight, BarChart3, Globe2, GraduationCap, MapPin, Trophy, Users, Wrench, type LucideIcon } from "lucide-react";
import { CoverArt, cn, coverFromSeed, type Tone } from "@/components/stage";
import type { Initiative } from "@/features/institutional/lib/roboticar";

/* ------------------------------------------------------------------ */
/*  Peças compartilhadas dos projetos do Roboticar.                     */
/*                                                                      */
/*  ProjectCover: capa gerada a partir do nome (sempre a mesma para o   */
/*  mesmo projeto), na cor da categoria, com o monograma do projeto e   */
/*  uma pequena rede: um nó por competição atendida (o motivo do        */
/*  símbolo do Roboticar).                                              */
/* ------------------------------------------------------------------ */

export const CATEGORY: Record<Initiative["category"], { icon: LucideIcon; tone: Tone; text: string }> = {
  Competição: { icon: Trophy, tone: "primary", text: "text-primary" },
  Aprender: { icon: GraduationCap, tone: "secondary", text: "text-secondary" },
  Ferramenta: { icon: Wrench, tone: "accent", text: "text-[color-mix(in_oklab,var(--color-accent)_55%,var(--color-base-content))]" },
  Dados: { icon: BarChart3, tone: "info", text: "text-info" },
  Comunidade: { icon: Users, tone: "success", text: "text-success" },
};

export const COMPETITION_LABEL: Record<string, string> = { fll: "FLL", ftc: "FTC", obr: "OBR", frc: "FRC", wro: "WRO" };

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Duas iniciais: "Game Manual 0 (gm0)" → "GM", "FTCScout" → "FT". */
export function monogram(name: string) {
  const words = name
    .replace(/\(.*?\)/g, "")
    .split(/[\s_-]+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w) && !["e", "da", "de", "do", "para", "a", "o", "em"].includes(w.toLowerCase()));
  const letters = words.length >= 2 ? words[0][0] + words[1][0] : (words[0] ?? name).slice(0, 2);
  return letters.toUpperCase();
}

export function RegionTag({ region, onColor = false }: { region: Initiative["region"]; onColor?: boolean }) {
  return (
    <span
      className={cn(
        "stage-label inline-flex items-center gap-1 rounded-tl-md rounded-br-md px-2 py-1",
        onColor ? "bg-black/45 text-white backdrop-blur-sm" : "bg-base-200 text-base-content/70",
      )}
    >
      {region === "brasil" ? <MapPin size={11} aria-hidden /> : <Globe2 size={11} aria-hidden />}
      {region === "brasil" ? "Brasil" : "Mundo"}
    </span>
  );
}

export function ProjectCover({
  project,
  size = "md",
  className,
}: {
  project: Initiative;
  size?: "md" | "lg";
  className?: string;
}) {
  const cat = CATEGORY[project.category];
  const Icon = cat.icon;
  const { pattern } = coverFromSeed(project.name);
  const light = cat.tone === "accent";

  return (
    <div aria-hidden className={cn("relative isolate overflow-hidden", className)}>
      <CoverArt pattern={pattern} tone={cat.tone} seed={project.name} className="absolute inset-0 -z-10 transition-transform duration-700 motion-safe:group-hover:scale-105" />
      <span className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_0%_100%,rgb(0_0_0/0.35),transparent_60%)]" />

      {/* monograma */}
      <span
        className={cn(
          "stage-display absolute bottom-3 left-4 leading-none drop-shadow-[2px_2px_0_rgb(0_0_0/0.25)]",
          light ? "text-accent-content" : "text-white",
          size === "lg" ? "text-7xl sm:text-8xl" : "text-5xl",
        )}
      >
        {monogram(project.name)}
      </span>

      {/* categoria */}
      <span
        className={cn(
          "absolute right-3 top-3 grid place-items-center rounded-tl-lg rounded-br-lg bg-base-100 text-base-content shadow-[2px_2px_0_0_var(--stage-shadow)]",
          size === "lg" ? "size-11" : "size-9",
        )}
      >
        <Icon size={size === "lg" ? 20 : 17} strokeWidth={1.9} />
      </span>

      {/* rede: um nó por competição */}
      <span className="absolute bottom-4 right-4 flex items-center">
        {project.competitions.map((c, i) => (
          <span key={c} className="flex items-center">
            {i > 0 && <span className={cn("block h-px w-4", light ? "bg-accent-content/60" : "bg-white/70")} />}
            <span
              className={cn(
                "grid place-items-center rounded-full border font-mono font-black",
                light ? "border-accent-content/70 bg-accent-content/10 text-accent-content" : "border-white/80 bg-black/25 text-white",
                size === "lg" ? "size-11 text-[11px]" : "size-8 text-[9px]",
              )}
            >
              {COMPETITION_LABEL[c] ?? c.toUpperCase()}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

/** Rodapé do card: domínio + seta de link externo. */
export function ProjectFooter({ url }: { url: string }) {
  return (
    <div className="mt-auto flex items-center justify-between gap-3 border-t border-base-300 pt-4">
      <span className="truncate font-mono text-xs text-base-content/60">{hostOf(url)}</span>
      <ArrowUpRight
        size={17}
        aria-hidden
        className="shrink-0 text-base-content/45 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-base-content"
      />
    </div>
  );
}
