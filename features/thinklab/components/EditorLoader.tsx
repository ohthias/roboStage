/** Enquanto o quadro chega: a mesma moldura do editor, para nada pular quando ele abre. */
export function EditorLoader() {
  return (
    <main id="conteudo" role="status" aria-busy="true" aria-label="Abrindo o quadro" className="flex h-dvh w-full flex-col overflow-hidden bg-base-100">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-base-300 px-3">
        <div className="skeleton h-6 w-20" />
        <div className="skeleton h-6 w-44" />
        <div className="skeleton ml-auto h-8 w-24" />
      </div>
      <div className="relative flex-1 bg-[radial-gradient(var(--color-base-300)_1px,transparent_1px)] [background-size:24px_24px]">
        <div className="skeleton absolute bottom-3 left-1/2 h-11 w-[min(34rem,90%)] -translate-x-1/2 rounded-xl" />
      </div>
    </main>
  );
}
