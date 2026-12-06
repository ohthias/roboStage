/** Limites do DebugDeck. Ajuste aqui; a interface lê os mesmos valores. */
export const DEBUG_DECK_CONFIG = {
  /** Tamanho máximo por arquivo, em MB. */
  maxFileMB: 25,
  /** A partir deste tamanho, o processamento vai para um Web Worker. */
  workerThresholdBytes: 512 * 1024,
  /** Pontos desenhados por série no gráfico (os dados originais ficam intactos). */
  maxChartPoints: 1200,
  /** Séries sobrepostas no mesmo gráfico. */
  maxOverlay: 3,
  /** Marcadores de erro/aviso desenhados no gráfico. */
  maxChartMarkers: 150,
  /** Linhas de contexto antes e depois do evento selecionado. */
  contextLines: 6,
  /** Mínimo de ocorrências para um par nome=valor do log virar série. */
  minLogSeriesSamples: 5,
} as const;

export const ACCEPTED_EXTENSIONS = [".txt", ".log", ".logcat", ".csv", ".json"] as const;

export const maxFileBytes = () => DEBUG_DECK_CONFIG.maxFileMB * 1024 * 1024;
