import { LucideIcon } from "lucide-react";

interface HeaderToolProps {
  NameTool: string;
  DescriptionTool: string;
  IconTool: LucideIcon;
  /** uma linha só: para ferramentas em que a tela de trabalho precisa de altura */
  compact?: boolean;
}

// Cabeçalho das telas do QuickBrick na Stage UI: kicker mono, ícone em caixa
// com canto recortado e sombra dura, título em Roboto black.
export default function HeaderTool({ NameTool, DescriptionTool, IconTool, compact }: HeaderToolProps) {
  if (compact)
    return (
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-primary text-primary-content">
          <IconTool size={18} />
        </span>
        <h1 className="stage-display text-2xl">{NameTool}</h1>
        <p className="min-w-0 basis-full text-sm text-base-content/65 lg:flex-1 lg:basis-0">{DescriptionTool}</p>
      </header>
    );
  return (
    <header className="flex flex-col items-start gap-3 px-4 pt-8">
      <p className="stage-kicker text-base-content/45">/ QUICKBRICK STUDIO</p>
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary text-primary-content shadow-[4px_4px_0_0_var(--stage-shadow)]">
          <IconTool size={22} />
        </span>
        <h1 className="stage-display text-3xl sm:text-4xl">{NameTool}</h1>
      </div>
      <p className="max-w-2xl text-base leading-relaxed text-base-content/65">{DescriptionTool}</p>
    </header>
  );
}
