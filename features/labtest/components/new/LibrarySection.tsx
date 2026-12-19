"use client";

// Biblioteca da liga no CalibraBot: escolha a liga, o teste pronto (agrupado
// por tipo de componente) e as medições que a equipe vai anotar. Mostra o
// passo a passo de medição antes de criar, para todo mundo medir igual.

import Link from "next/link";
import {
  Battery,
  Blocks,
  Bot,
  Calculator,
  Camera,
  Clapperboard,
  Cog,
  Compass,
  Cpu,
  Crosshair,
  Footprints,
  GitFork,
  Grip,
  Joystick,
  LifeBuoy,
  Lightbulb,
  MapPin,
  Mountain,
  MoveVertical,
  Navigation,
  Palette,
  Radio,
  RotateCw,
  Settings2,
  Shapes,
  Spline,
  Timer,
  Unplug,
  Workflow,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { kit } from "@/components/stage/tool/kit-classes";
import { groupPresets, type CalibraLibrary } from "@/features/labtest/lib/calibra-libraries";
import { Note } from "./FormBits";

const LIBRARY_ICON: Record<string, LucideIcon> = {
  "fll-challenge": Blocks,
  "fll-future-edition": Bot,
  "obr-resgate": LifeBuoy,
  "obr-artistica": Clapperboard,
  ftc: Cog,
};

const PRESET_ICON: Record<string, LucideIcon> = {
  "fll-reta": Footprints,
  "fll-giro": RotateCw,
  "fll-largada": MapPin,
  "fll-linha": Palette,
  "fll-acessorio": Grip,
  "fll-troca": Unplug,
  "fll-bateria": Battery,
  "sensor-cor": Palette,
  "motor-duplo": Cpu,
  "motor-simples": Settings2,
  controle: Joystick,
  ia: Bot,
  rotina: Workflow,
  "obr-cor": Palette,
  "obr-seguidor": Spline,
  "obr-gap": Spline,
  "obr-verde": GitFork,
  "obr-obstaculo": Shapes,
  "obr-rampa": Mountain,
  "obr-vitimas": Crosshair,
  "obr-captura": Grip,
  "art-marca": MapPin,
  "art-tempo": Timer,
  "art-gatilho": Zap,
  "art-comunicacao": Radio,
  "art-mecanismo": Settings2,
  "art-luz-som": Lightbulb,
  "art-autonomia": Battery,
  "art-estrutura": Shapes,
  "ftc-drive": Navigation,
  "ftc-odometria": Compass,
  "ftc-imu": RotateCw,
  "ftc-elevador": MoveVertical,
  "ftc-intake": Grip,
  "ftc-servo": Settings2,
  "ftc-visao": Camera,
  "ftc-bateria": Battery,
};

export function LibrarySection({
  libraries,
  library,
  selectLibrary,
  preset,
  selectPreset,
  params,
  toggleParam,
}: {
  libraries: CalibraLibrary[];
  library: string;
  selectLibrary: (id: string) => void;
  preset: string;
  selectPreset: (id: string) => void;
  params: string[];
  toggleParam: (name: string) => void;
}) {
  if (libraries.length === 0) {
    return (
      <Note tone="info">
        As bibliotecas trazem testes prontos da FLL Challenge, Future Edition, OBR Resgate, OBR Artística e FTC. Elas aparecem
        conforme as ligas da sua conta.{" "}
        <Link href="/dashboard/settings?tab=ligas" className="font-semibold text-primary hover:underline">
          Ativar ligas
        </Link>
      </Note>
    );
  }

  const current = libraries.find((l) => l.id === library) ?? null;
  const chosen = current?.presets.find((p) => p.id === preset) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-base-content/80">Liga</legend>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Biblioteca da liga">
          {libraries.map((lib) => {
            const Icon = LIBRARY_ICON[lib.id] ?? Cpu;
            const active = lib.id === library;
            return (
              <button
                key={lib.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => selectLibrary(lib.id)}
                className={`flex items-start gap-3 rounded-tl-xl rounded-br-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active ? "border-primary bg-primary/5" : "border-base-300 hover:border-base-content/25"
                }`}
              >
                <Icon className={`mt-0.5 size-5 shrink-0 ${active ? "text-primary" : "text-base-content/45"}`} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{lib.nome}</span>
                  <span className="block text-xs leading-5 text-base-content/55">{lib.descricao}</span>
                  <span className="mt-1 block font-mono text-[10px] uppercase tracking-wide text-base-content/45">
                    {lib.presets.length} testes · {lib.plataforma}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {current && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-base-content/80">Teste</legend>
          <p className="mb-3 text-xs text-base-content/50">
            Cada teste estuda um componente isolado. Para medir a missão, a saída ou a partida inteira, use o Competitivo.
          </p>
          <div className="flex flex-col gap-4" role="radiogroup" aria-label={`Testes da biblioteca ${current.nome}`}>
            {groupPresets(current.presets).map((group) => (
              <div key={group.grupo}>
                <p className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/45">{group.grupo}</p>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {group.presets.map((item) => {
                    const Icon = PRESET_ICON[item.id] ?? Cpu;
                    const active = item.id === preset;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => selectPreset(item.id)}
                        className={`flex flex-col items-start gap-1.5 rounded-tl-xl rounded-br-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active ? "border-primary bg-primary/5" : "border-base-300 hover:border-base-content/25"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Icon className={`size-4 ${active ? "text-primary" : "text-base-content/45"}`} />
                          <span className="text-sm font-semibold">{item.label}</span>
                        </span>
                        <span className="text-xs leading-5 text-base-content/55">{item.resumo}</span>
                        <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wide text-base-content/45">
                          {item.relevantePara}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {chosen && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <fieldset>
            <legend className="mb-1.5 flex w-full items-baseline justify-between text-sm font-medium text-base-content/80">
              Medições anotadas
              <span className="font-mono text-xs font-normal text-base-content/45">
                {params.length}/{chosen.params.length}
              </span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {chosen.params.map((param) => {
                const checked = params.includes(param.nome);
                return (
                  <label
                    key={param.nome}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-tl-lg rounded-br-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                      checked ? "border-primary/50 bg-primary/5" : "border-base-300 hover:border-base-content/25"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="checkbox checkbox-primary checkbox-xs mt-0.5"
                      checked={checked}
                      onChange={() => toggleParam(param.nome)}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-1.5 text-sm font-medium">
                        {param.rotulo}
                        {param.calc && (
                          <span
                            className="inline-flex items-center gap-0.5 font-mono text-[10px] font-normal uppercase text-primary"
                            title="Calculado a partir das outras medições"
                          >
                            <Calculator className="size-3" />
                            auto
                          </span>
                        )}
                        {param.unidade && (
                          <span className="font-mono text-[11px] font-normal text-base-content/45">{param.unidade}</span>
                        )}
                        {param.menorMelhor && (
                          <span className="text-[10px] font-normal text-base-content/45">menor é melhor</span>
                        )}
                      </span>
                      <span className="block text-xs text-base-content/50">{param.descricao}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-base-content/50">
              Campos <span className="font-mono">AUTO</span> são calculados pelo LabTest e levam junto as medições de que dependem.
            </p>
          </fieldset>

          <aside className="order-first flex flex-col gap-2 self-start rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/40 p-4 lg:order-none lg:sticky lg:top-24">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{chosen.componente}</p>
            {chosen.comoMedir && chosen.comoMedir.length > 0 && (
              <>
                <p className="text-sm font-semibold">Como medir</p>
                <ol className="list-decimal space-y-1 pl-4 text-xs leading-5 text-base-content/70">
                  {chosen.comoMedir.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </>
            )}
            {chosen.bomSinal && (
              <p className="text-xs text-base-content/65">
                <span className="font-semibold">Pronto quando:</span> {chosen.bomSinal}
              </p>
            )}
            {chosen.repeticoes && (
              <p className="text-xs text-base-content/55">Faça pelo menos {chosen.repeticoes} execuções nas mesmas condições.</p>
            )}
            <Link href="/dashboard/labtest?modo=calibrabot" className={`${kit.btn} ${kit.xs} mt-1 self-start`}>
              Ver estudos do CalibraBot
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
