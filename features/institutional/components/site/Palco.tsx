import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Estrada, type Placa } from "./Estrada";
import { Janela } from "./Janela";
import { BASE, type Base } from "./Moldura";
import { Movimento } from "./Movimento";
import "./site.css";

/**
 * Topo das páginas de ferramenta: a promessa em cima e a tela de verdade logo
 * abaixo, grande, sobre a base colorida que sangra até a borda direita. A
 * segunda tela, menor, mostra o passo seguinte. `Movimento` levanta a tela
 * conforme a rolagem.
 */
export function Palco({
  title,
  lead,
  actions,
  note,
  tela,
  segunda,
  base = "azura",
  recorte,
  caminhos,
}: {
  title: ReactNode;
  lead: ReactNode;
  actions: ReactNode;
  note?: ReactNode;
  tela: TelaId;
  segunda?: TelaId;
  base?: Base;
  recorte?: string;
  caminhos: Placa[];
}) {
  return (
    <>
      <Movimento />
      <header className="bg-base-100">
        <div className="px-6">
          <div className="mx-auto grid max-w-7xl items-end gap-x-16 gap-y-6 pb-10 pt-12 lg:grid-cols-[1.35fr_1fr] lg:pb-14 lg:pt-16 [&>*]:min-w-0">
            <h1 className="stage-display text-balance text-5xl leading-[0.95] sm:text-6xl xl:text-[5.25rem]">{title}</h1>
            <div>
              <p className="max-w-lg text-pretty text-lg leading-8 text-base-content/85">{lead}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">{actions}</div>
              {note && <p className="mt-3 text-base-content/80">{note}</p>}
            </div>
          </div>
        </div>
        <div className={cn("overflow-hidden pl-6 pr-6 pt-9 sm:pt-14 lg:ml-[max(1.5rem,calc((100vw-80rem)/2))] lg:rounded-tl-[4rem] lg:pl-14 lg:pr-[max(1.5rem,calc((100vw-80rem)/2))]", BASE[base])}>
          <div className={cn("relative", segunda && "lg:pr-[17%]")}>
            <div data-palco className="origin-bottom">
              <Janela id={tela} link={false} recorte={cn("rounded-none", recorte ?? "aspect-[16/10] lg:aspect-[16/8.6]")} sizes="(min-width: 1280px) 66rem, 100vw" priority className="rounded-br-none border-b-0" />
            </div>
            {segunda && (
              <div data-moldura="2" className="absolute bottom-10 right-0 hidden w-[36%] lg:block" style={{ transform: "rotate(2deg)" }}>
                <Janela id={segunda} link={false} sizes="26rem" />
              </div>
            )}
          </div>
        </div>
      </header>
      <Estrada items={caminhos} label="Caminhos desta página" />
    </>
  );
}
