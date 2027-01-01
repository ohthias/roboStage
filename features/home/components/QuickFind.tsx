"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Lock, Search } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { FIND_TOP, find } from "../lib/find";

/**
 * "O que você quer fazer?": digita, escolhe, abriu. Segue o padrão combobox com
 * lista: as setas andam, Enter abre, Esc fecha. Sem digitar, mostra os atalhos.
 *
 * `inline` deixa os resultados no fluxo (dentro do diálogo do menu); senão, eles
 * abrem por cima da página, sem empurrar o conteúdo.
 */
export function QuickFind({
  label = "O que você quer fazer?",
  placeholder = "Ex.: pontuar BIOGLOW",
  inline,
  autoFocus,
  onPick,
  className,
}: {
  label?: string;
  placeholder?: string;
  inline?: boolean;
  autoFocus?: boolean;
  onPick?: () => void;
  className?: string;
}) {
  const id = useId();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);

  const results = find(query);
  const typed = query.trim().length > 0;
  const showing = typed && (inline || open);
  const current = Math.min(at, results.length - 1);

  const go = (href: string) => {
    onPick?.();
    setOpen(false);
    router.push(href);
  };

  return (
    <div
      ref={box}
      className={cn("relative w-full", className)}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <label htmlFor={id} className="mb-2 block font-bold">
        {label}
      </label>
      <div className="relative">
        <Search size={21} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          id={id}
          type="search"
          role="combobox"
          aria-expanded={showing && results.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showing && results.length ? `${id}-${current}` : undefined}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              if (!results.length) return;
              e.preventDefault();
              setOpen(true);
              setAt((current + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
            } else if (e.key === "Enter" && results[current]) {
              e.preventDefault();
              go(results[current].href);
            } else if (e.key === "Escape" && showing && !inline) {
              e.preventDefault();
              setOpen(false);
            }
          }}
          className="h-16 w-full rounded-tl-2xl rounded-br-2xl border-2 border-base-content bg-base-100 pl-13 pr-4 text-lg text-base-content placeholder:text-base-content/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      <AnimatePresence>
        {showing && (
          <motion.div
            key="resultados"
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "text-base-content",
              inline ? "mt-3" : "absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-tl-2xl rounded-br-2xl border-2 border-base-content bg-base-100 shadow-xl",
            )}
          >
            {results.length > 0 ? (
              <ul id={`${id}-list`} role="listbox" aria-label="Resultados" className="max-h-[22rem] overflow-y-auto">
                {results.map((r, i) => (
                  <li
                    key={r.href}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === current}
                    onPointerMove={() => i !== current && setAt(i)}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey) window.open(r.href, "_blank", "noopener");
                      else go(r.href);
                    }}
                    className={cn("flex min-h-14 cursor-pointer items-center gap-4 border-b border-base-300 px-4 py-2 last:border-0", i === current && "bg-base-content text-base-100")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-bold">
                        {r.label}
                        {r.account && (
                          <>
                            <Lock size={13} aria-hidden className="shrink-0 opacity-75" />
                            <span className="sr-only">(usa a conta)</span>
                          </>
                        )}
                      </span>
                      <span className="block truncate text-sm opacity-80">{r.hint}</span>
                    </span>
                    <ArrowRight size={17} aria-hidden className={cn("shrink-0", i !== current && "opacity-40")} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn("leading-6", !inline && "p-4")}>
                Nada com “{query.trim()}”. Tente o nome da liga ou da ferramenta, ou abra a <TextLink href="/help">central de ajuda</TextLink>.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <p className="sr-only" aria-live="polite">
        {typed && `${results.length} ${results.length === 1 ? "resultado" : "resultados"}`}
      </p>

      {!(inline && typed) && (
        <ul aria-label="Mais abertos" className="mt-3 flex flex-wrap gap-x-5 gap-y-0.5">
          {FIND_TOP.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                onClick={onPick}
                className="inline-flex min-h-10 items-center text-[0.95rem] font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
