"use client";

import { Kbd } from "@robostage/stageui/core/Typography";
import { ToolDialog } from "@robostage/stageui/tool/Tool";

const GROUPS: [string, [string, string][]][] = [
  [
    "Criar",
    [
      ["V", "Selecionar"],
      ["F", "Forma"],
      ["S", "Seta"],
      ["T", "Texto"],
      ["P, M, B", "Caneta, marca-texto, pincel"],
      ["X", "Borracha"],
      ["Shift ao desenhar", "Linha reta"],
      ["E", "Escrever um diagrama"],
      ["G", "Gráfico"],
      ["I", "Adesivos, peças e ícones"],
      ["Enter", "Com forma ou texto na mão, põe no centro"],
      ["Ctrl + setas", "Próximo passo naquela direção"],
      ["Duplo clique", "Texto na folha, ou editar o item"],
    ],
  ],
  [
    "Editar",
    [
      ["Enter", "Editar o texto ou os dados"],
      ["Setas", "Mover (com Shift, 10×)"],
      ["Ctrl + D", "Duplicar"],
      ["Ctrl + C / V", "Copiar e colar, até entre quadros"],
      ["Ctrl + G", "Agrupar (com Shift, desagrupar)"],
      ["L", "Ligar os dois itens escolhidos"],
      ["Ctrl + Alt + G", "Agrupar numa moldura"],
      ["Delete", "Excluir"],
      ["Ctrl + Z", "Desfazer (com Shift, refazer)"],
      ["Alt ao arrastar", "Mover sem encaixar"],
    ],
  ],
  [
    "Ver",
    [
      ["Espaço + arrastar", "Andar pela folha"],
      ["Setas", "Andar pela folha, sem nada escolhido"],
      ["Ctrl + roda", "Aproximar e afastar"],
      ["0", "Enquadrar tudo"],
      ["N", "Próximo item (com Shift, o anterior)"],
      ["Alt + N", "Somar o próximo item à seleção"],
      ["Ctrl + E", "Exportar (N e Espaço escolhem os itens na folha)"],
      ["?", "Esta lista"],
    ],
  ],
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <ToolDialog open size="xl" title="Atalhos do teclado" onClose={onClose}>
      <div tabIndex={0} role="region" aria-label="Lista de atalhos" className="grid gap-6 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map(([name, list]) => (
          <section key={name}>
            <h3 className="mb-2 text-[13px] font-bold">{name}</h3>
            <dl className="space-y-1.5 text-[13px]">
              {list.map(([keys, what]) => (
                <div key={keys} className="flex items-baseline justify-between gap-3">
                  <dt className="order-2 shrink-0">
                    <Kbd>{keys}</Kbd>
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-base-content/70">No Mac, use ⌘ no lugar de Ctrl. Cole uma tabela para virar gráfico, ou uma imagem da área de transferência.</p>
    </ToolDialog>
  );
}
