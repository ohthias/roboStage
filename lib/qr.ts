/**
 * QR code de um endereço, sem dependência: modo byte, correção M, versões 1 a 6
 * (até 106 caracteres). Devolve a grade de módulos; quem chama desenha.
 */
const SPEC = [
  // [codewords de correção por bloco, blocos, dados por bloco]
  [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27],
] as const;

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function correction(data: number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(gen.length + 1).fill(0);
    gen.forEach((g, j) => {
      next[j] ^= g;
      next[j + 1] ^= mul(g, EXP[i]);
    });
    gen = next;
  }
  const rest = [...data, ...new Array<number>(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    if (lead) gen.forEach((g, j) => (rest[i + j] ^= mul(g, lead)));
  }
  return rest.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(g: boolean[][]): number {
  const n = g.length;
  let score = 0;
  const lines = [...g, ...g.map((_, c) => g.map((row) => row[c]))];
  for (const line of lines) {
    for (let i = 0, run = 1; i < n; i++, run++) {
      if (i + 1 < n && line[i + 1] === line[i]) continue;
      if (run >= 5) score += run - 2;
      run = 0;
    }
    const s = line.map((v) => (v ? "1" : "0")).join("");
    for (let i = 0; i + 11 <= n; i++) if (s.startsWith("10111010000", i) || s.startsWith("00001011101", i)) score += 40;
  }
  for (let r = 0; r + 1 < n; r++) for (let c = 0; c + 1 < n; c++) if (g[r][c] === g[r][c + 1] && g[r][c] === g[r + 1][c] && g[r][c] === g[r + 1][c + 1]) score += 3;
  const dark = g.flat().filter(Boolean).length / (n * n);
  return score + Math.floor(Math.abs(dark * 100 - 50) / 5) * 10;
}

export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  const v = SPEC.findIndex(([, blocks, size]) => bytes.length + 2 <= blocks * size);
  if (v < 0) throw new Error("Endereço grande demais para o QR code.");
  const [ec, blocks, size] = SPEC[v];
  const total = blocks * size;

  let bits = "0100" + bytes.length.toString(2).padStart(8, "0") + bytes.map((b) => b.toString(2).padStart(8, "0")).join("");
  bits += "0".repeat(Math.min(4, total * 8 - bits.length));
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
  const data = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2));
  for (let i = 0; data.length < total; i++) data.push(i % 2 ? 0x11 : 0xec);

  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * size, (i + 1) * size));
  const codes = parts.map((p) => correction(p, ec));
  const stream = [
    ...Array.from({ length: size }, (_, i) => parts.map((p) => p[i])).flat(),
    ...Array.from({ length: ec }, (_, i) => codes.map((c) => c[i])).flat(),
  ].map((b) => b.toString(2).padStart(8, "0")).join("");

  const n = 21 + v * 4;
  const grid: (boolean | null)[][] = Array.from({ length: n }, () => new Array<boolean | null>(n).fill(null));
  const put = (r: number, c: number, on: boolean) => {
    if (r >= 0 && c >= 0 && r < n && c < n) grid[r][c] = on;
  };
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]])
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) put(r0 + r, c0 + c, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)));
  if (v > 0) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) put(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) {
    grid[6][i] ??= i % 2 === 0;
    grid[i][6] ??= i % 2 === 0;
  }
  // Reserva o lugar do formato antes de escrever os dados.
  const format: [number, number][][] = [
    [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]],
    [...Array.from({ length: 7 }, (_, i): [number, number] => [n - 1 - i, 8]), ...Array.from({ length: 8 }, (_, i): [number, number] => [8, n - 8 + i])],
  ];
  format.flat().forEach(([r, c]) => put(r, c, false));
  put(n - 8, 8, true);

  const free = grid.map((row) => row.map((x) => x === null));
  let k = 0;
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [right, right - 1]) if (free[r][c]) grid[r][c] = stream[k++] === "1";
    }
  }

  let best: boolean[][] = [];
  let low = Infinity;
  MASKS.forEach((mask, m) => {
    const g = grid.map((row, r) => row.map((x, c) => !!x !== (free[r][c] && mask(r, c))));
    // Correção M é 00; os 15 bits levam o código BCH e a máscara fixa.
    let rem = m << 10;
    for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    const code = ((m << 10) | rem) ^ 0x5412;
    for (const spots of format) spots.forEach(([r, c], i) => (g[r][c] = ((code >> (14 - i)) & 1) === 1));
    const p = penalty(g);
    if (p < low) {
      low = p;
      best = g;
    }
  });
  return best;
}

/** Um único caminho SVG, na escala de um módulo por unidade. */
export const qrPath = (grid: boolean[][]) => grid.flatMap((row, r) => row.flatMap((on, c) => (on ? [`M${c} ${r}h1v1h-1z`] : []))).join("");
