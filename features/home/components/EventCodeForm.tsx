import { Radio } from "lucide-react";
import { Button, cn } from "@robostage/stageui";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";

/** Leva o código para a entrada do ShowLive, que decide se é telão, mesa ou sala. Formulário comum: funciona sem JS. */
export function EventCodeForm({ className }: { className?: string }) {
  return (
    <form action={`${SHOWLIVE_URL}/entrar`} method="get" className={cn("w-full", className)}>
      <label htmlFor="codigo-evento" className="mb-1.5 block text-sm font-semibold">
        Código do evento, da mesa ou da sala
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="codigo-evento"
          name="code"
          required
          maxLength={9}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABC234"
          className="h-12 w-full min-w-0 rounded-tl-lg rounded-br-lg border border-base-content/30 bg-base-100 px-4 sm:flex-1 font-mono text-lg uppercase tracking-widest text-base-content placeholder:text-base-content/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
        <Button type="submit" iconLeft={<Radio size={18} aria-hidden />} className="h-12">
          Entrar no evento
        </Button>
      </div>
    </form>
  );
}
