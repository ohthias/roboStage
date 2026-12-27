'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  Download,
  LayoutTemplate,
  Trash2,
  Keyboard,
  PackageOpen,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Check,
  Loader2,
  AlertCircle,
  Save,
} from 'lucide-react';
import { IconButton, ToolBadge, ToolButton, ToolMenu } from '@robostage/stageui/tool/Tool';
import { kit } from '@robostage/stageui/tool/kit-classes';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface NavbarProps {
  /** Nome do ThinkLab exibido no breadcrumb. */
  title?: string;
  /** Destino do botão "Voltar". */
  backHref?: string;
  /** Slot central (ferramentas do canvas). */
  children?: React.ReactNode;

  saveStatus: SaveStatus;
  onSave: () => void;
  onOpenExport: () => void;
  onOpenTemplates: () => void;
  onOpenShortcuts: () => void;
  onOpenDatabase?: () => void;
  onOpenGraphicAssets?: () => void;
  onClearCanvas: () => void;
  elementCount: number;

  isLibraryOpen: boolean;
  onToggleLibrary: () => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null;
  const meta = {
    saving: { tone: 'ink' as const, icon: <Loader2 className="size-3 animate-spin" />, text: 'Salvando…' },
    error: { tone: 'primary' as const, icon: <AlertCircle className="size-3" />, text: 'Não salvo' },
    saved: { tone: 'success' as const, icon: <Check className="size-3" />, text: 'Salvo' },
  }[status];
  return (
    <span className="hidden md:inline-flex" role="status" aria-live="polite">
      <ToolBadge tone={meta.tone}>
        {meta.icon}
        {meta.text}
      </ToolBadge>
    </span>
  );
}

export function Navbar({
  title,
  backHref = '/dashboard/thinklab',
  children,
  saveStatus,
  onSave,
  onOpenExport,
  onOpenTemplates,
  onOpenShortcuts,
  onOpenDatabase,
  onOpenGraphicAssets,
  onClearCanvas,
  elementCount,
  isLibraryOpen,
  onToggleLibrary,
  isInspectorOpen,
  onToggleInspector,
}: NavbarProps) {
  return (
    <header className="shrink-0 px-3 sm:px-4 py-2 lg:py-0 lg:h-16 border-b border-base-300 bg-base-100 grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2 z-30 select-none">
      <h1 className="sr-only">{title || 'Sem título'}</h1>
      {/* Esquerda: voltar + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <Link href={backHref} className={`${kit.btn} ${kit.sm} shrink-0 gap-1`}>
          <ChevronLeft />
          <span className="max-sm:sr-only">Voltar</span>
        </Link>

        <div className="hidden md:flex items-center gap-1.5 text-sm min-w-0">
          <span className="text-base-content/45 shrink-0">ThinkLab /</span>
          <span aria-hidden="true" className="font-medium truncate">{title || 'Sem título'}</span>
        </div>

        {/* Alternadores dos painéis em telas menores */}
        <div className="flex lg:hidden items-center gap-1 ml-auto">
          <IconButton label="Alternar painel de componentes" icon={<PanelLeft />} active={isLibraryOpen} onClick={onToggleLibrary} />
        </div>
      </div>

      {/* Centro: ferramentas */}
      <div className="col-span-2 row-start-2 lg:col-span-1 lg:row-start-1 lg:col-start-2 min-w-0 flex justify-start lg:justify-center overflow-x-auto [scrollbar-width:none]">
        {children}
      </div>

      {/* Direita: ações */}
      <div className="flex items-center justify-end gap-2 lg:col-start-3">
        <SaveIndicator status={saveStatus} />

        <ToolMenu
          label={<><MoreHorizontal className="size-4" /><span className="sr-only">Mais ações</span></>}
          align="end"
          className="[&>button>svg:last-child]:hidden [&>button]:size-8 [&>button]:px-0"
          items={[
            { label: 'Modelos prontos', icon: <LayoutTemplate />, onSelect: onOpenTemplates },
            ...(onOpenGraphicAssets ? [{ label: 'Galeria de gráficos', icon: <PackageOpen />, onSelect: onOpenGraphicAssets }] : []),
            { label: 'Atalhos do teclado', icon: <Keyboard />, hint: '?', onSelect: onOpenShortcuts },
            'divider',
            { label: 'Limpar canvas', icon: <Trash2 />, danger: true, disabled: elementCount === 0, onSelect: onClearCanvas },
          ]}
        />

        <IconButton
          label="Alternar painel de propriedades"
          icon={<PanelRight />}
          active={isInspectorOpen}
          onClick={onToggleInspector}
          className="lg:hidden"
        />

        <ToolButton icon={<Download />} onClick={onOpenExport} title="Exportar em SVG, PNG, PDF ou JSON (Ctrl+E)">
          <span className="max-sm:sr-only">Exportar</span>
        </ToolButton>

        <ToolButton variant="primary" icon={<Save />} onClick={onSave} disabled={saveStatus === 'saving'} title="Salvar agora (Ctrl+S)">
          <span className="max-sm:sr-only">Salvar</span>
        </ToolButton>
      </div>
    </header>
  );
}
