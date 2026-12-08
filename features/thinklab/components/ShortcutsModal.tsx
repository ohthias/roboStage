'use client';

import React from 'react';
import { Keyboard } from 'lucide-react';
import { Kbd } from '@/components/stage/core/Typography';
import { Panel, ToolButton, ToolDialog } from '@/components/stage/tool/Tool';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const SHORTCUT_GROUPS = [
    {
      title: 'Ferramentas de Criação',
      shortcuts: [
        { key: '1 ou V', desc: 'Ferramenta de Seleção / Mover' },
        { key: '2 ou R', desc: 'Retângulo / Processo' },
        { key: '3 ou D', desc: 'Losango / Decisão' },
        { key: '4 ou C', desc: 'Início / Fim (Terminator)' },
        { key: '5 ou B', desc: 'Banco de Dados (Cilindro)' },
        { key: '6 ou P', desc: 'Entrada / Saída (Paralelogramo)' },
        { key: '7 ou E', desc: 'Círculo / Elipse' },
        { key: '8 ou A', desc: 'Seta de Fluxo' },
        { key: '9 ou L', desc: 'Linha Reta' },
        { key: 'B', desc: 'Curva Bézier Avançada' },
        { key: 'M', desc: 'Polígono / Caminho Editável' },
        { key: 'P', desc: 'Caneta Livre (Freedraw)' },
        { key: 'T ou 0', desc: 'Inserir Texto Livre' },
        { key: 'E', desc: 'Borracha (Apagar)' },
      ],
    },
    {
      title: 'Navegação no Canvas',
      shortcuts: [
        { key: 'Espaço + Arrastar', desc: 'Mover pelo canvas (Pan)' },
        { key: 'Scroll do mouse', desc: 'Rolar pelo canvas' },
        { key: 'Ctrl + Scroll', desc: 'Aumentar / Diminuir Zoom' },
        { key: '+ ou -', desc: 'Zoom in / Zoom out' },
      ],
    },
    {
      title: 'Edição & Manipulação',
      shortcuts: [
        { key: 'Segurar Alt ao arrastar', desc: 'Desativar Snap (guias inteligentes)' },
        { key: 'Ctrl + E', desc: 'Exportar (SVG, PNG, PDF)' },
        { key: 'Arraste da Biblioteca', desc: 'Inserir componentes e gráficos' },
        { key: 'Arrastar Pontos (Roxo/Amarelo)', desc: 'Ajustar curvatura da Bézier' },
        { key: 'Arrastar Vértices (Índigo)', desc: 'Remodelar polígonos e caminhos' },
        { key: 'Ctrl + G', desc: 'Agrupar elementos selecionados' },
        { key: 'Ctrl + Shift + G', desc: 'Desagrupar elementos' },
        { key: 'Shift + Clique', desc: 'Seleção múltipla de itens' },
        { key: 'Duplo Clique', desc: 'Editar texto direto na forma' },
        { key: 'Delete / Backspace', desc: 'Excluir elemento(s) selecionado(s)' },
        { key: 'Ctrl + D', desc: 'Duplicar elemento(s) ou grupo' },
        { key: 'Ctrl + Z', desc: 'Desfazer ação anterior' },
        { key: 'Ctrl + Y / Ctrl+Shift+Z', desc: 'Refazer ação' },
        { key: 'Arrastar área vazia', desc: 'Seleção em caixa (múltiplos itens)' },
      ],
    },
  ];

  return (
    <ToolDialog
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={<Keyboard />}
      title="Atalhos de teclado e dicas"
      description="Produtividade rápida para diagramar e desenhar fluxogramas."
      footer={
        <ToolButton variant="primary" onClick={onClose}>
          Entendido
        </ToolButton>
      }
    >
      <div className="grid grid-cols-1 gap-3 py-2 md:grid-cols-2">
        {SHORTCUT_GROUPS.map((group, gi) => (
          <Panel
            key={group.title}
            title={group.title}
            className={`motion-safe:animate-rise ${gi === 2 ? 'md:col-span-2' : ''}`}
          >
            <dl className="grid gap-y-1.5">
              {group.shortcuts.map((s) => (
                <div key={s.key + s.desc} className="flex items-center justify-between gap-3">
                  <dt className="text-base-content/75">{s.desc}</dt>
                  <dd className="flex shrink-0 flex-wrap justify-end gap-1">
                    {s.key.split(/\s+ou\s+/).map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        ))}
      </div>
    </ToolDialog>
  );
}
