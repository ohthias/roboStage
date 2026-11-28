"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Copy, FilePlus2, FolderOpen, Pencil, Trash2, X } from "lucide-react";
import { IconButton, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput, cn, useToolConfirm } from "@/components/stage";
import { copyName, createLibrary, type KV, type LibraryItem, type LibraryOptions } from "@/features/quickbrick/shared/lib/localLibrary";

/* ------------------------------------------------------------------ */
/*  Biblioteca local: vários arquivos da mesma ferramenta no navegador. */
/* ------------------------------------------------------------------ */

const memoryKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

function browserKV(): KV {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    /* armazenamento bloqueado */
  }
  return memoryKV();
}

/**
 * Abre o último arquivo usado (o componente só monta no navegador; use
 * `library.initial` como estado inicial). `onSwitch` recebe o arquivo aberto
 * ao trocar, criar ou excluir. Combine com `useLibraryAutosave`.
 */
export function useLocalLibrary<T>(
  opts: LibraryOptions<T> & { withName: (doc: T, name: string) => T },
  onSwitch: (doc: T) => void,
) {
  const optsRef = useRef(opts);
  const [lib] = useState(() => createLibrary<T>(browserKV(), opts));
  const [boot] = useState(() => lib.init());
  const [id, setId] = useState(boot.id);
  const switchRef = useRef(onSwitch);
  useEffect(() => {
    switchRef.current = onSwitch;
  });

  /** arquivo aberto, mantido em dia pelo useLibraryAutosave */
  const docRef = useRef<T>(boot.doc);

  const switchTo = useCallback(
    (nid: string, d: T) => {
      lib.setCurrent(nid);
      setId(nid);
      switchRef.current(d);
    },
    [lib],
  );

  const actions = useMemo(
    () => ({
      list: () => lib.list(),
      save: (d: T) => lib.save(id, d),
      open(nid: string) {
        lib.save(id, docRef.current);
        const d = lib.load(nid);
        if (d) switchTo(nid, d);
        return !!d;
      },
      create(d: T) {
        lib.save(id, docRef.current);
        switchTo(lib.create(d), d);
      },
      duplicate(sid: string) {
        lib.save(id, docRef.current);
        const src = lib.load(sid);
        if (!src) return;
        const name = copyName(optsRef.current.nameOf(src), lib.list().map((i) => i.name));
        lib.create(optsRef.current.withName(src, name));
      },
      rename(sid: string, name: string) {
        if (sid === id) {
          switchRef.current(optsRef.current.withName(docRef.current, name));
          return;
        }
        const d = lib.load(sid);
        if (d) lib.save(sid, optsRef.current.withName(d, name));
      },
      remove(sid: string) {
        lib.remove(sid);
        if (sid !== id) return;
        const next = lib.list()[0];
        const d = next && lib.load(next.id);
        if (next && d) switchTo(next.id, d);
        else {
          const f = optsRef.current.fallback();
          switchTo(lib.create(f), f);
        }
      },
    }),
    [lib, id, switchTo],
  );

  return { id, initial: boot.doc, docRef, ...actions };
}

/** Salva o arquivo aberto sozinho, 300 ms depois da última alteração. */
export function useLibraryAutosave<T>(library: Pick<LocalLibrary<T>, "docRef" | "save" | "id">, doc: T) {
  const { docRef, save } = library;
  useEffect(() => {
    docRef.current = doc;
    const t = setTimeout(() => save(doc), 300);
    return () => clearTimeout(t);
  }, [doc, docRef, save]);
}

export type LocalLibrary<T> = ReturnType<typeof useLocalLibrary<T>>;

/* ------------------------------------------------------------ diálogo */

const ago = (ts: number) => {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
};

export function LibraryDialog<T>({
  open,
  onClose,
  library,
  noun,
  icon,
  onNew,
}: {
  open: boolean;
  onClose: () => void;
  library: Pick<LocalLibrary<T>, "id" | "list" | "open" | "duplicate" | "rename" | "remove">;
  /** "arena", "apresentação" */
  noun: { one: string; many: string; gender: "a" | "o" };
  icon: ReactNode;
  onNew: () => void;
}) {
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const { confirm, dialog } = useToolConfirm();

  // relê o índice ao abrir e a cada mudança (o salvamento automático não re-renderiza a lista)
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` força a releitura
  const items: LibraryItem[] = useMemo(() => (open ? library.list() : []), [open, library, version]);

  const commitRename = (id: string) => {
    if (draft.trim()) library.rename(id, draft.trim());
    setEditing(null);
    setTimeout(refresh, 350);
  };

  const novo = noun.gender === "a" ? "Nova" : "Novo";

  return (
    <>
      <ToolDialog
        open={open}
        onClose={onClose}
        size="md"
        title={`Minh${noun.gender === "a" ? "as" : "os"} ${noun.many}`}
        description={`Ficam salv${noun.gender}s neste navegador. Para levar a outro computador, use Salvar .json.`}
        footer={
          <ToolButton
            variant="primary"
            icon={<FilePlus2 />}
            onClick={() => {
              onNew();
              onClose();
            }}
          >
            {novo} {noun.one}
          </ToolButton>
        }
      >
        {items.length === 0 ? (
          <ToolEmpty icon={icon} title={`Nenhum${noun.gender === "a" ? "a" : ""} ${noun.one} salv${noun.gender}`} />
        ) : (
          <ul className="-mx-1 flex flex-col gap-0.5">
            {items.map((it) => {
              const current = it.id === library.id;
              return (
                <li
                  key={it.id}
                  className={cn(
                    "group flex items-center gap-2.5 rounded-md px-2 py-1.5",
                    current ? "bg-primary/[0.07]" : "hover:bg-base-content/[0.04]",
                  )}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-base-200 text-base-content/65 [&>svg]:size-4">{icon}</span>
                  {editing === it.id ? (
                    <form
                      className="flex min-w-0 flex-1 items-center gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename(it.id);
                      }}
                    >
                      <ToolInput
                        autoFocus
                        aria-label="Novo nome"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(null))}
                        className="h-7"
                      />
                      <IconButton type="submit" size="xs" label="Salvar nome" icon={<Check />} />
                      <IconButton size="xs" label="Cancelar" icon={<X />} onClick={() => setEditing(null)} />
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-primary"
                      onClick={() => {
                        if (!current) library.open(it.id);
                        onClose();
                      }}
                    >
                      <span className={cn("block truncate text-[13px] font-semibold", current && "text-primary")}>{it.name}</span>
                      <span className="block text-[11px] text-base-content/50">editad{noun.gender} {ago(it.updatedAt)}</span>
                    </button>
                  )}
                  {current && editing !== it.id && <ToolBadge tone="primary">aberto</ToolBadge>}
                  {editing !== it.id && (
                    <span className="flex items-center opacity-70 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      {!current && (
                        <IconButton
                          size="xs"
                          label={`Abrir ${it.name}`}
                          icon={<FolderOpen />}
                          onClick={() => {
                            library.open(it.id);
                            onClose();
                          }}
                        />
                      )}
                      <IconButton
                        size="xs"
                        label={`Renomear ${it.name}`}
                        icon={<Pencil />}
                        onClick={() => {
                          setDraft(it.name);
                          setEditing(it.id);
                        }}
                      />
                      <IconButton
                        size="xs"
                        label={`Duplicar ${it.name}`}
                        icon={<Copy />}
                        onClick={() => {
                          library.duplicate(it.id);
                          refresh();
                        }}
                      />
                      <IconButton
                        size="xs"
                        variant="danger"
                        label={`Excluir ${it.name}`}
                        icon={<Trash2 />}
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Excluir “${it.name}”?`,
                            message: `Não dá para desfazer. Se quiser guardar, use Salvar .json antes.`,
                            confirmLabel: "Excluir",
                          });
                          if (!ok) return;
                          library.remove(it.id);
                          refresh();
                        }}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </ToolDialog>
      {open && dialog}
    </>
  );
}

/* ------------------------------------------------------------ atalhos */

export type ShortcutGroup = { title: string; items: { keys: string[]; label: string }[] };

export function ShortcutsDialog({ open, onClose, groups }: { open: boolean; onClose: () => void; groups: ShortcutGroup[] }) {
  return (
    <ToolDialog open={open} onClose={onClose} size="lg" title="Atalhos de teclado" description="Pressione ? a qualquer momento para abrir esta lista.">
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title}>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{g.title}</h3>
            <dl className="divide-y divide-base-300/70">
              {g.items.map((it) => (
                <div key={it.label} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="text-[13px] text-base-content/80">{it.label}</dt>
                  <dd className="flex shrink-0 items-center gap-1">
                    {it.keys.map((k, i) => (
                      <kbd
                        key={i}
                        className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-b-2 border-base-300 bg-base-200/70 px-1.5 font-mono text-[11px] font-semibold"
                      >
                        {k}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </ToolDialog>
  );
}

/** Abre os atalhos com "?" (fora de campos de texto). */
export function useShortcutKey(onOpen: () => void) {
  const ref = useRef(onOpen);
  useEffect(() => {
    ref.current = onOpen;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if (e.key === "?") {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/* -------------------------------------------------------- barra de status */

export function StatusBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 border-t border-base-300 bg-base-200/50 px-3 py-1.5 font-mono text-[11px] text-base-content/60",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatusItem({ label, children, tone }: { label?: string; children: ReactNode; tone?: "error" | "warn" | "ok" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        tone === "error" && "text-error",
        tone === "warn" && "text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]",
        tone === "ok" && "text-success",
      )}
    >
      {label && <span className="text-base-content/40">{label}</span>}
      <span className="font-semibold">{children}</span>
    </span>
  );
}
