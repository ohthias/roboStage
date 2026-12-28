import { ToolButton, ToolDialog, cn } from "@robostage/stageui";
import { MODES, type Mark, type Mode } from "../lib/game";
import { currentStreak, type Stats } from "../lib/progress";
import { Tile } from "./marks";

const LEGEND: [Mark, string][] = [
  ["hit", "Quadrado verde: a letra está no lugar certo."],
  ["near", "Círculo amarelo: a letra existe, mas em outro lugar."],
  ["miss", "Cinza com risco: a letra não está na palavra."],
];

export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title="Como jogar"
      size="sm"
      footer={
        <ToolButton variant="primary" onClick={onClose}>
          Jogar
        </ToolButton>
      }
    >
      <div className="flex flex-col gap-4 text-sm leading-relaxed">
        <p>Descubra a palavra de robótica. Cada tentativa mostra o que você acertou:</p>
        <ul className="flex flex-col gap-2">
          {LEGEND.map(([mark, text]) => (
            <li key={mark} className="flex items-center gap-3">
              <Tile letter="r" mark={mark} className="size-9 shrink-0 text-lg" />
              {text}
            </li>
          ))}
        </ul>
        <p>
          <b>Modos.</b> Fácil tem 5 ou 6 letras; médio, 7 ou 8; difícil, 9 ou 10. No binário, cada tentativa vale para duas palavras, com {MODES.binario.rows} linhas. O nome vem da física: binário é o par de forças que faz um corpo girar.
        </p>
        <p>
          <b>Pular uma letra.</b> Toque na casa que quer preencher ou use a barra de espaço e as setas. A palavra só é enviada completa.
        </p>
        <p>
          <b>Dica.</b> Mostra uma letra no lugar certo e gasta uma linha.
        </p>
        <p>Não precisa de acento, e Ç vale como C. Palavra que não está na lista não gasta linha. As palavras mudam à meia-noite de Brasília.</p>
      </div>
    </ToolDialog>
  );
}

export function StatsDialog({ open, onClose, mode, stats, today }: { open: boolean; onClose: () => void; mode: Mode; stats: Stats; today: string }) {
  const { label, rows } = MODES[mode];
  const dist = stats.dist.slice(0, rows);
  const top = Math.max(1, ...dist);
  const numbers = [
    ["Jogos", stats.played],
    ["Acertos", `${stats.played ? Math.round((stats.won / stats.played) * 100) : 0}%`],
    ["Dias seguidos", currentStreak(stats, today)],
    ["Recorde", stats.best],
  ];
  return (
    <ToolDialog open={open} onClose={onClose} title={`Estatísticas: ${label.toLowerCase()}`} description="Ficam só neste navegador." size="sm">
      <dl className="mb-6 grid grid-cols-4 gap-2">
        {numbers.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse justify-end">
            <dt className="text-xs">{name}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 text-sm font-bold">Acertos por linhas usadas</h3>
      <ol className="flex flex-col gap-1 text-sm tabular-nums">
        {dist.map((n, i) => (
          <li key={i} aria-label={`${i + 1}: ${n}`} className="flex items-center gap-2">
            <span className="w-3">{i + 1}</span>
            <span className={cn("h-5 min-w-0.5", n ? "bg-success" : "bg-base-300")} style={{ width: `${(n / top) * 80}%` }} />
            {n}
          </li>
        ))}
      </ol>
    </ToolDialog>
  );
}
