/**
 * Tipos mínimos da Web Serial API (não fazem parte do lib.dom do TypeScript)
 * e tradução dos erros para mensagens que uma equipe iniciante entende.
 */

export type SerialPortInfoLike = { usbVendorId?: number; usbProductId?: number };

export interface SerialPortLike extends EventTarget {
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number; dataBits?: number; stopBits?: number; parity?: "none" | "even" | "odd"; bufferSize?: number; flowControl?: "none" | "hardware" }): Promise<void>;
  close(): Promise<void>;
  getInfo(): SerialPortInfoLike;
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
}

export interface SerialLike extends EventTarget {
  requestPort(options?: { filters?: SerialPortInfoLike[] }): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
}

export function getSerial(): SerialLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & { serial?: SerialLike };
  return nav.serial ?? null;
}

export type SupportInfo = { supported: boolean; reason: string | null };

export function serialSupport(): SupportInfo {
  if (typeof window === "undefined") return { supported: false, reason: null };
  if (!window.isSecureContext) return { supported: false, reason: "A conexão USB só funciona em páginas seguras (https)." };
  if (!getSerial()) {
    const ua = navigator.userAgent;
    const mobile = /Android|iPhone|iPad|iPod/i.test(ua);
    return {
      supported: false,
      reason: mobile
        ? "Navegadores de celular não acessam portas USB seriais. Use o modo de demonstração aqui ou abra o ReflectLab no computador."
        : "Este navegador não tem a Web Serial API. Use Google Chrome, Microsoft Edge ou Opera no computador. Enquanto isso, o modo de demonstração funciona normalmente.",
    };
  }
  return { supported: true, reason: null };
}

/** Mensagem amigável para um erro de abertura, leitura ou escolha de porta. */
export function friendlySerialError(err: unknown): { message: string; silent: boolean } {
  const e = err as { name?: string; message?: string } | null;
  const name = e?.name ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (name === "NotFoundError") return { message: "Nenhuma porta escolhida.", silent: true };
  if (name === "SecurityError") return { message: "O navegador bloqueou o acesso à porta. Verifique as permissões do site.", silent: false };
  if (name === "InvalidStateError") return { message: "A porta já está aberta nesta página. Desconecte e tente de novo.", silent: false };
  if (name === "NetworkError" || msg.includes("failed to open")) {
    return {
      message: "Não foi possível abrir a porta. Ela pode estar em uso pelo Monitor Serial da Arduino IDE ou por outra aba: feche-os e tente de novo.",
      silent: false,
    };
  }
  if (name === "BreakError" || name === "FramingError" || name === "ParityError") {
    return { message: "Os dados chegaram corrompidos. Confira se o baud rate é o mesmo do código carregado na placa.", silent: false };
  }
  if (name === "BufferOverrunError") return { message: "Chegaram dados rápido demais. Aumente o intervalo de amostragem no código.", silent: false };
  if (msg.includes("device has been lost") || msg.includes("disconnected")) {
    return { message: "O dispositivo foi desconectado. Confira o cabo USB e conecte de novo.", silent: false };
  }
  return { message: `Erro na comunicação serial${e?.message ? `: ${e.message}` : "."}`, silent: false };
}
