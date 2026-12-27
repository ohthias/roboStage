"use client";

/**
 * Renderizador de documentos (HTML): desenha o `DocModel` como uma folha em
 * milímetros. É a pré-visualização e também a cópia usada na impressão.
 * O PDF desenha o mesmo modelo em `lib/pdf.ts`.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { DocBlock, DocModel, InlineCell } from "@/features/quickdoc/lib/model";
import { teamLine } from "@/features/quickdoc/lib/model";
import { IMAGE_MM, pageMargin, pageSize } from "@/features/quickdoc/lib/pdf";
import { accentInk, onAccent } from "@/features/quickdoc/lib/theme";
import "./quickdoc.css";

const MM = 96 / 25.4; // px por mm em CSS

function Cell({ cell }: { cell: InlineCell }) {
  return (
    <div className="qd-cell" style={{ flex: `${cell.span} 1 0` }} data-options={cell.options ? "" : undefined}>
      <span className="qd-label">{cell.label}</span>
      {cell.options ? (
        <div className="qd-options">
          {cell.options.map((o) => (
            <span key={o}>{o}</span>
          ))}
        </div>
      ) : (
        <div className="qd-value">{cell.value ?? ""}</div>
      )}
    </div>
  );
}

function Block({ block }: { block: DocBlock }) {
  switch (block.kind) {
    case "row":
      return (
        <div className="qd-row">
          {block.cells.map((c, i) => (
            <Cell key={i} cell={c} />
          ))}
        </div>
      );
    case "text":
      return (
        <div className="qd-block">
          {block.label && <span className="qd-label">{block.label}</span>}
          {block.text !== null ? (
            <div className="qd-text">{block.text}</div>
          ) : (
            <div className="qd-lines" aria-label="Linhas para escrever">
              {Array.from({ length: block.lines }, (_, i) => (
                <div key={i} />
              ))}
            </div>
          )}
        </div>
      );
    case "code":
      return (
        <div className="qd-block">
          {block.label && <span className="qd-label">{block.label}</span>}
          {block.text !== null ? (
            <pre className="qd-code">{block.text}</pre>
          ) : (
            <div className="qd-lines" aria-label="Linhas para escrever">
              {Array.from({ length: block.lines }, (_, i) => (
                <div key={i} />
              ))}
            </div>
          )}
        </div>
      );
    case "images": {
      const per = block.items.length === 1 ? 1 : 2;
      return (
        <div className="qd-block">
          {block.label && <span className="qd-label">{block.label}</span>}
          <div className="qd-images" style={{ gridTemplateColumns: `repeat(${per}, minmax(0, 1fr))`, "--qd-img-h": `${IMAGE_MM[per as 1 | 2]}mm` } as CSSProperties}>
            {block.items.map((it, i) => (
              <figure key={i}>
                {it.src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL local
                  <img src={it.src} alt={it.caption || `Imagem ${i + 1}`} style={{ aspectRatio: it.ratio }} />
                ) : (
                  <div className="qd-image-blank" style={{ aspectRatio: it.ratio }} />
                )}
                {it.caption && <figcaption>{it.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      );
    }
    case "checklist":
      return (
        <div className="qd-block">
          {block.label && <span className="qd-label">{block.label}</span>}
          <ul className="qd-checks" data-cols={block.columns}>
            {block.items.map((it, i) => (
              <li key={i}>
                <span className="qd-box" data-checked={it.checked ? "" : undefined} role="img" aria-label={it.checked ? "Marcado" : "Não marcado"} />
                <span>{it.label}</span>
              </li>
            ))}
            {Array.from({ length: block.extraLines }, (_, i) => (
              <li key={`x${i}`} data-blank="">
                <span className="qd-box" />
              </li>
            ))}
          </ul>
        </div>
      );
    case "table": {
      const total = block.columns.reduce((s, c) => s + c.weight, 0);
      return (
        <div className="qd-block">
          {block.label && <span className="qd-label">{block.label}</span>}
          <table className="qd-table" data-blank={block.blank ? "" : undefined}>
            <colgroup>
              {block.columns.map((c, i) => (
                <col key={i} style={{ width: `${(c.weight / total) * 100}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {block.columns.map((c, i) => (
                  <th key={i} scope="col" data-type={c.type}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => {
                    const type = block.columns[ci].type;
                    return (
                      <td key={ci} data-type={type}>
                        {type === "check" ? <span className="qd-box" data-checked={cell === true ? "" : undefined} role="img" aria-label={cell === true ? "Marcado" : "Não marcado"} /> : typeof cell === "string" ? cell : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

export function DocumentPaper({ model, variant = "preview" }: { model: DocModel; variant?: "preview" | "print" }) {
  const { w, h } = pageSize(model);
  const m = pageMargin(model);
  const team = teamLine(model);
  const style = {
    "--qd-accent": model.accent,
    "--qd-on-accent": onAccent(model.accent),
    "--qd-accent-ink": accentInk(model.accent),
    width: variant === "preview" ? `${w}mm` : undefined,
    minHeight: variant === "preview" ? `${h}mm` : undefined,
    padding: variant === "preview" ? `${m}mm` : undefined,
  } as CSSProperties;
  const metaCells: InlineCell[] = [];
  if (model.date !== null) metaCells.push({ label: "Data", value: model.date || null, span: model.responsibles !== null ? 0.3 : 1 });
  if (model.responsibles !== null) metaCells.push({ label: "Responsáveis", value: model.responsibles || null, span: model.date !== null ? 0.7 : 1 });

  return (
    <article className="qd-paper" data-size={model.page.size} data-clean={model.clean ? "" : undefined} style={style} aria-label={`Documento: ${model.title}`}>
      {/* Cabeçalho no padrão do Header das ferramentas: papel pontilhado, canto recortado e sombra dura na cor da equipe */}
      <header className="qd-header">
        <div className="qd-header-main">
          {!model.clean && (
            <div className="qd-kicker">
              <span className="qd-dot" aria-hidden /> ROBOSTAGE <i>/</i> QUICKDOC <i>/</i> {model.subtitle}
            </div>
          )}
          <h2 className="qd-title">{model.title}</h2>
          {team && <span className="qd-team">{team}</span>}
        </div>
        {(model.team.logo || model.blank) && (
          <div className="qd-header-side">
            {model.team.logo && (
              // data URL local, sem otimização do next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img className="qd-logo" src={model.team.logo.dataUrl} alt={team ? `Logotipo de ${team}` : "Logotipo da equipe"} />
            )}
            {model.blank && <span className="qd-blank-tag">Para preencher</span>}
          </div>
        )}
      </header>
      {metaCells.length > 0 && (
        <div className="qd-meta">
          {metaCells.map((c, i) => (
            <Cell key={i} cell={c} />
          ))}
        </div>
      )}

      {model.sections.map((s, i) => (
        <section key={i} className="qd-section">
          <h3 className="qd-section-title">
            {model.clean ? (
              `${i + 1}. ${s.title}`
            ) : (
              <>
                <span className="qd-section-num">{String(i + 1).padStart(2, "0")}</span>
                <span className="qd-section-slash" aria-hidden>
                  /
                </span>
                {s.title}
              </>
            )}
          </h3>
          {s.description && <p className="qd-section-desc">{s.description}</p>}
          {s.blocks.map((b, j) => (
            <Block key={j} block={b} />
          ))}
        </section>
      ))}

      {model.signatures && model.signatures.length > 0 && (
        <div className="qd-signatures" style={{ gridTemplateColumns: `repeat(${Math.min(model.signatures.length, w < 160 ? 2 : 3)}, 1fr)` }}>
          {model.signatures.map((r) => (
            <div key={r}>{r}</div>
          ))}
        </div>
      )}
      {!model.clean && (
        <footer className="qd-footer">
          <span>
            ROBOSTAGE <i>/</i> QUICKDOC
          </span>
          <span>{model.title}</span>
        </footer>
      )}
    </article>
  );
}

/**
 * Pré-visualização: folha em tamanho real reduzida para caber na coluna, com
 * marcas aproximadas de quebra de página.
 */
export function DocumentPreview({ model }: { model: DocModel }) {
  const box = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const { w, h } = pageSize(model);
  const m = pageMargin(model);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / (w * MM)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);

  useEffect(() => {
    const el = paper.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    setHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  // Área útil de cada página (sem margens), para marcar onde a folha quebra
  const usable = (h - m * 2) * MM;
  const breaks: number[] = [];
  for (let y = m * MM + usable; y < height - m * MM - 1; y += usable) breaks.push(y);

  return (
    <div ref={box} className="w-full">
      <div className="relative mx-auto" style={{ width: w * MM * scale, height: height * scale }}>
        <div ref={paper} className="absolute left-0 top-0 origin-top-left rounded-sm shadow-[0_1px_3px_rgba(0,0,0,0.12),0_8px_24px_-12px_rgba(0,0,0,0.25)]" style={{ transform: `scale(${scale})` }}>
          <DocumentPaper model={model} />
          {breaks.map((y, i) => (
            <div key={i} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#9b948a]" style={{ top: y }}>
              <span className="absolute right-2 -translate-y-1/2 rounded bg-white px-1.5 font-mono text-[10px] text-[#706960]">≈ página {i + 2}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
