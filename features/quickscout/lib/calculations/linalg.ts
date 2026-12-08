/**
 * Mínimos quadrados com regularização (ridge), resolvidos por QR de
 * Householder sobre a matriz aumentada [A; √λ·I]. Mais estável que montar
 * AᵀA (que eleva ao quadrado o número de condição) e sempre tem solução,
 * mesmo com equipes de poucas partidas ou grupos de equipes que nunca se
 * cruzaram (sistema subdeterminado).
 */

export type LeastSquaresResult = {
  x: number[];
  /** diag((AᵀA + λI)⁻¹): base do erro padrão de cada coeficiente. */
  covDiag: number[];
  /** Soma dos quadrados dos resíduos (só das linhas de A). */
  rss: number;
  rows: number;
  cols: number;
};

/**
 * Resolve min ‖A·x − b‖² + λ‖x‖².
 * A é m×n (linhas = alianças em partidas, colunas = equipes).
 */
export function ridgeLeastSquares(A: number[][], b: number[], lambda: number): LeastSquaresResult {
  const m = A.length;
  const n = m ? A[0].length : 0;
  if (n === 0) return { x: [], covDiag: [], rss: 0, rows: m, cols: 0 };
  const sq = Math.sqrt(Math.max(lambda, 1e-9));
  const rows = m + n;
  // Matriz aumentada em colunas (Float64Array por coluna = acesso contíguo no QR).
  const M: Float64Array[] = Array.from({ length: n }, (_, j) => {
    const col = new Float64Array(rows);
    for (let i = 0; i < m; i++) col[i] = A[i][j];
    col[m + j] = sq;
    return col;
  });
  const y = new Float64Array(rows);
  for (let i = 0; i < m; i++) y[i] = b[i];

  // QR de Householder: aplica as reflexões em M e em y.
  for (let k = 0; k < n; k++) {
    const col = M[k];
    let norm = 0;
    for (let i = k; i < rows; i++) norm += col[i] * col[i];
    norm = Math.sqrt(norm);
    if (norm === 0) continue;
    const alpha = col[k] > 0 ? -norm : norm;
    const v = new Float64Array(rows - k);
    v[0] = col[k] - alpha;
    for (let i = k + 1; i < rows; i++) v[i - k] = col[i];
    let vnorm2 = 0;
    for (let i = 0; i < v.length; i++) vnorm2 += v[i] * v[i];
    if (vnorm2 === 0) continue;
    const reflect = (target: Float64Array) => {
      let dot = 0;
      for (let i = 0; i < v.length; i++) dot += v[i] * target[k + i];
      const f = (2 * dot) / vnorm2;
      for (let i = 0; i < v.length; i++) target[k + i] -= f * v[i];
    };
    for (let j = k; j < n; j++) reflect(M[j]);
    reflect(y);
  }

  // R x = Qᵀ y (triangular superior n×n)
  const R = (i: number, j: number) => M[j][i];
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let j = i + 1; j < n; j++) s -= R(i, j) * x[j];
    const d = R(i, i);
    x[i] = Math.abs(d) < 1e-12 ? 0 : s / d;
  }

  // (AᵀA + λI)⁻¹ = R⁻¹ R⁻ᵀ → diag = soma dos quadrados das linhas de R⁻¹.
  const Rinv: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let j = 0; j < n; j++) {
    // resolve R · col = e_j
    for (let i = n - 1; i >= 0; i--) {
      let s = i === j ? 1 : 0;
      for (let k = i + 1; k < n; k++) s -= R(i, k) * Rinv[k][j];
      const d = R(i, i);
      Rinv[i][j] = Math.abs(d) < 1e-12 ? 0 : s / d;
    }
  }
  const covDiag = Rinv.map((row) => row.reduce((acc, v) => acc + v * v, 0));

  let rss = 0;
  for (let i = 0; i < m; i++) {
    let pred = 0;
    for (let j = 0; j < n; j++) pred += A[i][j] * x[j];
    rss += (b[i] - pred) ** 2;
  }
  return { x, covDiag, rss, rows: m, cols: n };
}
