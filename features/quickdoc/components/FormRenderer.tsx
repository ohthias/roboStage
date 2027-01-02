"use client";

/**
 * Renderizador de formulários: desenha qualquer modelo a partir do schema.
 * Um componente por tipo de campo; nenhum modelo tem tela própria.
 */
import { memo, useId, type CSSProperties, type ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";

import { IconButton, Panel, ToolBadge, ToolButton, ToolInput, ToolSelect, cn, kit } from "@robostage/stageui";
import type {
  ChecklistField,
  ChecklistItemValue,
  DocField,
  DocImage,
  DocTemplate,
  DocValues,
  FieldValue,
  TableField,
  TableRowValue,
} from "@/features/quickdoc/types";
import { emptyRow, isFieldEmpty, newId } from "@/features/quickdoc/lib/values";
import { ToolCheckbox } from "@/components/kit";
import { ImagesInput } from "./ImagesInput";

type OnChange = (fieldId: string, value: FieldValue) => void;

const SPAN: Record<NonNullable<DocField["width"]>, string> = {
  full: "col-span-6",
  half: "col-span-6 @md:col-span-3",
  third: "col-span-6 @md:col-span-2",
};

/* ------------------------------------------------------------- rótulo */

function FieldShell({ field, inputId, children, as = "div" }: { field: DocField; inputId: string; children: ReactNode; as?: "div" | "fieldset" }) {
  const helpId = `${inputId}-help`;
  const labelContent = (
    <>
      <span>{field.label}</span>
      {field.optional && <span className="font-normal text-base-content/45">(opcional)</span>}
    </>
  );
  const Comp = as;
  return (
    <Comp className={cn("min-w-0", SPAN[field.width ?? "full"], as === "fieldset" && "border-0 p-0")}>
      {as === "fieldset" ? (
        <legend className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[12px] font-semibold text-base-content/75">{labelContent}</legend>
      ) : (
        <label htmlFor={inputId} className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[12px] font-semibold text-base-content/75">
          {labelContent}
        </label>
      )}
      {children}
      {field.help && (
        <p id={helpId} className="mt-1 text-[11px] text-base-content/50">
          {field.help}
        </p>
      )}
    </Comp>
  );
}

/* ------------------------------------------------------------- campos */

function ChecklistInput({ field, value, onChange, inputId }: { field: ChecklistField; value: ChecklistItemValue[]; onChange: (v: ChecklistItemValue[]) => void; inputId: string }) {
  const set = (id: string, patch: Partial<ChecklistItemValue>) => onChange(value.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  return (
    <div className="space-y-1">
      <ul className={cn("grid gap-x-4 gap-y-0.5", (field.columns ?? 1) === 2 && "@md:grid-cols-2")}>
        {value.map((item) => (
          <li key={item.id} className="flex min-h-9 items-center gap-2 rounded-md px-1 hover:bg-base-content/[0.04]">
            <ToolCheckbox
              id={`${inputId}-${item.id}`}
              checked={item.checked}
              onChange={(e) => set(item.id, { checked: e.target.checked })}
              aria-label={item.custom ? item.label || "Item sem nome" : undefined}
            />
            {item.custom ? (
              <>
                <input
                  className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-[13px] hover:border-base-300 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  value={item.label}
                  placeholder="Novo item"
                  aria-label="Texto do item"
                  maxLength={300}
                  onChange={(e) => set(item.id, { label: e.target.value })}
                />
                <IconButton label={`Remover ${item.label || "item"}`} icon={<X />} size="xs" onClick={() => onChange(value.filter((i) => i.id !== item.id))} />
              </>
            ) : (
              <label htmlFor={`${inputId}-${item.id}`} className="flex-1 cursor-pointer py-1.5 text-[13px] leading-snug">
                {item.label}
              </label>
            )}
          </li>
        ))}
      </ul>
      {field.allowAdd && (
        <ToolButton size="xs" variant="ghost" icon={<Plus />} onClick={() => onChange([...value, { id: newId("c"), label: "", checked: false, custom: true }])}>
          Adicionar item
        </ToolButton>
      )}
    </div>
  );
}

function TableInput({ field, value, onChange, labelId }: { field: TableField; value: TableRowValue[]; onChange: (v: TableRowValue[]) => void; labelId: string }) {
  const weights = field.columns.map((c) => (c.type === "check" ? "3.25rem" : `minmax(0,${c.weight ?? 1}fr)`));
  const style = { "--qd-cols": `${weights.join(" ")} 2rem` } as CSSProperties;
  const setCell = (rowId: string, colId: string, v: string | boolean) =>
    onChange(value.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: v } } : r)));

  return (
    <div className="space-y-1.5" role="group" aria-labelledby={labelId}>
      {/* cabeçalho só quando há largura para a grade */}
      <div aria-hidden className="hidden gap-1.5 px-1 @lg:grid @lg:[grid-template-columns:var(--qd-cols)]" style={style}>
        {field.columns.map((c) => (
          <span key={c.id} className={cn("truncate text-[11px] font-semibold uppercase tracking-wide text-base-content/50", c.type === "check" && "text-center")}>
            {c.label}
            {c.unit ? ` (${c.unit})` : ""}
          </span>
        ))}
      </div>
      <ol className="space-y-1.5">
        {value.map((row, ri) => (
          <li
            key={row.id}
            className="grid grid-cols-2 items-start gap-1.5 rounded-md border border-base-300 bg-base-100 p-2 @lg:items-start @lg:border-0 @lg:bg-transparent @lg:p-0 @lg:px-1 @lg:[grid-template-columns:var(--qd-cols)]"
            style={style}
            aria-label={`Linha ${ri + 1}`}
          >
            {field.columns.map((c, ci) => {
              const id = `${labelId}-${row.id}-${c.id}`;
              const label = `${c.label}${c.unit ? ` (${c.unit})` : ""}`;
              const v = row.cells[c.id];
              return (
                <div key={c.id} className={cn("min-w-0", c.type !== "check" && (c.weight ?? 1) >= 2 && "col-span-2 @lg:col-span-1", c.type === "check" && "flex flex-col @lg:items-center")}>
                  <label htmlFor={id} className="relative mb-0.5 block truncate text-[11px] font-semibold text-base-content/55 @lg:sr-only">
                    {label}
                    <span className="sr-only"> — linha {ri + 1}</span>
                  </label>
                  {c.type === "check" ? (
                    <span className="flex h-8 items-center">
                      <ToolCheckbox id={id} checked={v === true} onChange={(e) => setCell(row.id, c.id, e.target.checked)} />
                    </span>
                  ) : (
                    c.multiline ? (
                    <textarea
                      id={id}
                      rows={1}
                      value={typeof v === "string" ? v : ""}
                      maxLength={1000}
                      onChange={(e) => setCell(row.id, c.id, e.target.value)}
                      className={cn(kit.field, "block h-auto min-h-8 w-full resize-y py-1.5 leading-snug [field-sizing:content]")}
                    />
                    ) : (
                    <ToolInput
                      id={id}
                      type={c.type === "number" ? "number" : c.type === "date" ? "date" : "text"}
                      inputMode={c.type === "number" ? "decimal" : undefined}
                      step="any"
                      value={typeof v === "string" ? v : ""}
                      maxLength={1000}
                      onChange={(e) => setCell(row.id, c.id, e.target.value)}
                      autoFocus={false}
                      data-row={ri}
                      data-col={ci}
                    />
                    )
                  )}
                </div>
              );
            })}
            <div className="col-span-2 flex justify-end @lg:col-span-1">
              <IconButton label={`Remover linha ${ri + 1}`} icon={<Trash2 />} size="xs" onClick={() => onChange(value.filter((r) => r.id !== row.id))} />
            </div>
          </li>
        ))}
      </ol>
      <ToolButton size="xs" variant="ghost" icon={<Plus />} onClick={() => onChange([...value, emptyRow(field)])} disabled={value.length >= 200}>
        {field.addLabel ?? "Adicionar linha"}
      </ToolButton>
    </div>
  );
}

const FieldInput = memo(function FieldInput({ field, value, onChange, sectionTitle }: { field: DocField; value: FieldValue | undefined; onChange: OnChange; sectionTitle: string }) {
  const inputId = `qd-${useId().replace(/:/g, "")}-${field.id}`;
  const describedBy = field.help ? `${inputId}-help` : undefined;
  const str = typeof value === "string" ? value : "";
  const set = (v: FieldValue) => onChange(field.id, v);

  switch (field.type) {
    case "text":
      return (
        <FieldShell field={field} inputId={inputId}>
          <ToolInput id={inputId} value={str} placeholder={field.placeholder} maxLength={500} aria-describedby={describedBy} onChange={(e) => set(e.target.value)} />
        </FieldShell>
      );
    case "number":
      return (
        <FieldShell field={field} inputId={inputId}>
          <ToolInput
            id={inputId}
            type="number"
            inputMode="decimal"
            value={str}
            min={field.min}
            max={field.max}
            step={field.step ?? "any"}
            suffix={field.unit}
            aria-describedby={describedBy}
            onChange={(e) => set(e.target.value)}
          />
        </FieldShell>
      );
    case "date":
      return (
        <FieldShell field={field} inputId={inputId}>
          <ToolInput id={inputId} type="date" value={str} aria-describedby={describedBy} onChange={(e) => set(e.target.value)} />
        </FieldShell>
      );
    case "select":
      return (
        <FieldShell field={field} inputId={inputId}>
          <ToolSelect id={inputId} value={str} aria-describedby={describedBy} onChange={(e) => set(e.target.value)}>
            <option value="">Selecionar…</option>
            {field.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </ToolSelect>
        </FieldShell>
      );
    case "textarea":
      return (
        <FieldShell field={field} inputId={inputId}>
          <textarea
            id={inputId}
            value={str}
            rows={field.rows ?? 3}
            placeholder={field.placeholder}
            maxLength={8000}
            aria-describedby={describedBy}
            onChange={(e) => set(e.target.value)}
            spellCheck={!field.code}
            className={cn(kit.field, "block h-auto w-full resize-y py-1.5 leading-relaxed", field.code && "overflow-x-auto whitespace-pre font-mono text-[12px]")}
          />
        </FieldShell>
      );
    case "images":
      return (
        <FieldShell field={field} inputId={inputId} as="fieldset">
          <ImagesInput field={field} value={Array.isArray(value) ? (value as DocImage[]) : []} onChange={set} inputId={inputId} />
        </FieldShell>
      );
    case "checklist":
      return (
        <FieldShell field={field} inputId={inputId} as="fieldset">
          <ChecklistInput field={field} value={Array.isArray(value) ? (value as ChecklistItemValue[]) : []} onChange={set} inputId={inputId} />
        </FieldShell>
      );
    case "table":
      return (
        <div className="col-span-6 min-w-0">
          <p id={`${inputId}-label`} className={cn("mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[12px] font-semibold text-base-content/75", field.label === sectionTitle && !field.optional && "sr-only")}>
            {field.label}
            {field.optional && <span className="font-normal text-base-content/45">(opcional)</span>}
          </p>
          {field.help && <p className="-mt-0.5 mb-1.5 text-[11px] text-base-content/60">{field.help}</p>}
          <TableInput field={field} value={Array.isArray(value) ? (value as TableRowValue[]) : []} onChange={set} labelId={`${inputId}-label`} />
        </div>
      );
  }
});

/* -------------------------------------------------------------- seções */

export function FormRenderer({ template, values, onChange, header }: { template: DocTemplate; values: DocValues; onChange: OnChange; header?: ReactNode }) {
  return (
    <div className="space-y-3">
      {header}
      {template.sections.map((section) => {
        const filled = section.fields.filter((f) => !isFieldEmpty(f, values[f.id])).length;
        return (
          <Panel
            key={section.id}
            title={section.title}
            collapsible
            actions={
              <ToolBadge tone={filled === section.fields.length ? "success" : "ink"}>
                {filled}/{section.fields.length}
              </ToolBadge>
            }
          >
            {section.hint && (
              <p className="-mt-0.5 mb-3 max-w-prose text-[12px] leading-relaxed text-base-content/70">
                {section.points ? <strong className="font-semibold text-base-content">Vale {section.points} pontos. </strong> : null}
                {section.hint}
              </p>
            )}
            {section.description && <p className="-mt-0.5 mb-2 text-[12px] text-base-content/55">{section.description}</p>}
            <div className="@container">
              <div className="grid grid-cols-6 gap-x-3 gap-y-3.5">
                {section.fields.map((f) => (
                  <FieldInput key={f.id} field={f} value={values[f.id]} onChange={onChange} sectionTitle={section.title} />
                ))}
              </div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
