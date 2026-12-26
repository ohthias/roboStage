'use client';
import { kit } from '@robostage/stageui/tool/kit-classes';
import { ToolTabs } from '@robostage/stageui/tool/Tool';

import React, { useState } from 'react';
import { MessageCircleQuestion, PackageOpen, LayoutTemplate } from 'lucide-react';
import { CanvasElement, GraphicAsset, PredefinedComponent } from '@/features/thinklab/types';
import { ComponentLibrary } from './ComponentLibrary';
import { LayersPanel } from './LayersPanel';
import { MissionsPanel } from './MissionsPanel';
import { cn } from './editor-ui';

interface EditorSidebarProps {
  elements: CanvasElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onInsertComponent: (template: PredefinedComponent['template']) => void;
  onInsertAsset: (elements: GraphicAsset['elements'], assetName: string) => void;
  onOpenGraphicAssets: () => void;
  onOpenTemplates: () => void;
  onOpenHelp: () => void;
  focusSearchSignal?: number;
  className?: string;
}

type Tab = 'design' | 'missions' | 'layers';

/** Coluna esquerda do editor: abas Design / Camadas + rodapé de ajuda. */
export function EditorSidebar({
  elements,
  selectedIds,
  onSelectIds,
  onInsertComponent,
  onInsertAsset,
  onOpenGraphicAssets,
  onOpenTemplates,
  onOpenHelp,
  focusSearchSignal,
  className,
}: EditorSidebarProps) {
  const [tab, setTab] = useState<Tab>('design');

  // O atalho "/" sempre volta para a aba de componentes
  const [lastSignal, setLastSignal] = useState(focusSearchSignal);
  if (focusSearchSignal !== lastSignal) {
    setLastSignal(focusSearchSignal);
    if (tab !== 'design') setTab('design');
  }

  return (
    <aside
      aria-label="Componentes e camadas"
      className={cn('flex flex-col min-h-0 bg-base-100 border-r border-base-300 select-none', className)}
    >
      <ToolTabs
        label="Painel lateral"
        className="shrink-0 px-3"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'design', label: 'Design' },
          { value: 'missions', label: 'Missões' },
          { value: 'layers', label: 'Camadas', count: elements.length || undefined },
        ]}
      />

      {tab === 'design' && (
        <ComponentLibrary
          onInsertComponent={onInsertComponent}
          onInsertAsset={onInsertAsset}
          focusSearchSignal={focusSearchSignal}
        />
      )}
      {/* Mantém a aba montada para não recarregar as missões a cada troca */}
      <div className={cn('flex-col min-h-0 flex-1', tab === 'missions' ? 'flex' : 'hidden')}>
        <MissionsPanel onInsertAsset={onInsertAsset} />
      </div>
      {tab === 'layers' && <LayersPanel elements={elements} selectedIds={selectedIds} onSelectIds={onSelectIds} />}

      <div className="shrink-0 border-t border-base-300 px-2 py-2 flex flex-col">
        <button onClick={onOpenTemplates} className={`${kit.btn} ${kit.ghost} ${kit.sm} justify-start font-normal gap-2.5`}>
          <LayoutTemplate className="size-4" /> Modelos prontos
        </button>
        <button onClick={onOpenGraphicAssets} className={`${kit.btn} ${kit.ghost} ${kit.sm} justify-start font-normal gap-2.5`}>
          <PackageOpen className="size-4" /> Galeria de gráficos
        </button>
        <button onClick={onOpenHelp} className={`${kit.btn} ${kit.ghost} ${kit.sm} justify-start font-normal gap-2.5`}>
          <MessageCircleQuestion className="size-4" /> Precisa de ajuda?
        </button>
      </div>
    </aside>
  );
}
