'use client';

import React, { useState } from 'react';
import { LayoutTemplate, Plus, ArrowRight } from 'lucide-react';
import { Chip } from '@/components/stage/core/Tag';
import { PlainCard, ToolBadge, ToolButton, ToolDialog } from '@/components/stage/tool/Tool';
import { ThinkLabThumbnail } from './ThinkLabThumbnail';
import { DIAGRAM_TEMPLATES } from '@/features/thinklab/lib/templates';
import { CanvasElement } from '@/features/thinklab/types';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadTemplate: (elements: CanvasElement[], mode: 'replace' | 'append') => void;
}

export function TemplatesModal({
  isOpen,
  onClose,
  onLoadTemplate,
}: TemplatesModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const categories = [
    'Todos',
    'Gestão & Qualidade',
    'Design Thinking & UX',
    'Fluxograma',
    'Arquitetura',
  ];

  const filteredTemplates = DIAGRAM_TEMPLATES.filter(
    (t) => selectedCategory === 'Todos' || t.category === selectedCategory
  );

  return (
    <ToolDialog
      open={isOpen}
      onClose={onClose}
      size="xl"
      icon={<LayoutTemplate />}
      title="Modelos prontos"
      description="Ishikawa, 5W2H, mapa de empatia, fluxogramas e arquiteturas."
      bodyClassName="max-h-[70vh]"
      footer={
        <ToolButton variant="ghost" onClick={onClose}>
          Cancelar
        </ToolButton>
      }
    >
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-1.5 bg-base-100 px-4 pb-3 pt-1" role="group" aria-label="Categorias">
        {categories.map((cat) => (
          <Chip key={cat} active={selectedCategory === cat} onClick={() => setSelectedCategory(cat)}>
            {cat}
            {cat !== 'Todos' && (
              <span className="opacity-60">{DIAGRAM_TEMPLATES.filter((t) => t.category === cat).length}</span>
            )}
          </Chip>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 pb-2 sm:grid-cols-2">
        {filteredTemplates.map((tmpl, i) => (
          <div key={tmpl.id} className="motion-safe:animate-rise" style={{ animationDelay: `${Math.min(i * 40, 320)}ms` }}>
            <PlainCard
              className="h-full"
              media={
                <div className="aspect-[16/8] overflow-hidden bg-base-200/40">
                  <ThinkLabThumbnail elements={tmpl.elements} name={tmpl.name} className="h-full w-full" />
                </div>
              }
              title={tmpl.name}
              description={tmpl.description}
              meta={
                <span className="flex items-center gap-1.5">
                  <ToolBadge tone="primary">{tmpl.category}</ToolBadge>
                  <ToolBadge>{tmpl.elements.length} elementos</ToolBadge>
                </span>
              }
            >
              <div className="mt-3 flex justify-end gap-1.5">
                <ToolButton
                  size="xs"
                  icon={<Plus />}
                  title="Adiciona os elementos mantendo o que você já desenhou"
                  onClick={() => {
                    onLoadTemplate(tmpl.elements, 'append');
                    onClose();
                  }}
                >
                  Adicionar
                </ToolButton>
                <ToolButton
                  size="xs"
                  variant="primary"
                  icon={<ArrowRight />}
                  title="Substitui todo o canvas por este modelo"
                  onClick={() => {
                    onLoadTemplate(tmpl.elements, 'replace');
                    onClose();
                  }}
                >
                  Substituir
                </ToolButton>
              </div>
            </PlainCard>
          </div>
        ))}
      </div>
    </ToolDialog>
  );
}
