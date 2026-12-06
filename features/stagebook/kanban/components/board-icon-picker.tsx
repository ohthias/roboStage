"use client";

import { BOARD_ICON_PRESET } from "../lib/board-icons";

/** Grade de ícones do board (mesma lista aceita por `renameBoard`). */
export function BoardIconPicker({ value, onChange, disabled }: { value: string; onChange: (icon: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Ícone do board" className="grid grid-cols-6 gap-1.5">
      {BOARD_ICON_PRESET.map(({ name, label, icon: Icon }) => {
        const active = value === name;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={() => onChange(name)}
            className={`grid h-10 place-items-center rounded-md border transition-colors duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 ${
              active ? "border-primary/40 bg-primary/10 text-primary" : "border-base-300 text-base-content/55 hover:border-base-content/25 hover:text-base-content"
            }`}
          >
            <Icon size={17} strokeWidth={1.8} />
          </button>
        );
      })}
    </div>
  );
}
