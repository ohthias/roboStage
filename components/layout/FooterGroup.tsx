"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@robostage/stageui/lib";

/** Uma coluna do rodapé. No celular é uma gaveta, fechada, para a página não terminar em uma parede de links. */
export function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="min-w-0 border-b border-base-300 sm:border-0">
      <h2 className="font-black">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} className="flex min-h-13 w-full cursor-pointer items-center justify-between focus-visible:outline-3 focus-visible:outline-primary sm:hidden">
          {title}
          <ChevronDown size={20} aria-hidden className={cn("transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} />
        </button>
        <span className="hidden sm:block">{title}</span>
      </h2>
      <div id={id} className={cn("pb-4 sm:block sm:pb-0", !open && "hidden")}>
        {children}
      </div>
    </div>
  );
}
