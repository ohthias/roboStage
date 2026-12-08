"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LineBuffer } from "../lib/protocol";
import { friendlySerialError, getSerial, serialSupport, type SerialPortInfoLike, type SerialPortLike, type SupportInfo } from "../lib/serial";

export type SerialStatus = "idle" | "requesting" | "opening" | "open" | "closing" | "error";

export type AuthorizedPort = { index: number; info: SerialPortInfoLike };

type Options = {
  baudRate: number;
  /** Cada linha completa recebida (sem a quebra). */
  onLine: (line: string) => void;
  /** Chamado ao abrir a porta (para zerar contadores). */
  onOpen?: () => void;
};

/**
 * Conexão com a placa pela Web Serial API. Lê bytes, decodifica, junta
 * pacotes incompletos e entrega linhas. Fecha leitor, escritor e porta ao
 * desconectar, ao perder o cabo e ao desmontar o componente.
 */
export function useSerialConnection({ baudRate, onLine, onOpen }: Options) {
  const [support, setSupport] = useState<SupportInfo>({ supported: false, reason: null });
  const [status, setStatus] = useState<SerialStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [portInfo, setPortInfo] = useState<SerialPortInfoLike | null>(null);
  const [authorized, setAuthorized] = useState<AuthorizedPort[]>([]);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const loopRef = useRef<Promise<void> | null>(null);
  const keepReading = useRef(false);
  const portsRef = useRef<SerialPortLike[]>([]);
  const onLineRef = useRef(onLine);
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onLineRef.current = onLine;
    onOpenRef.current = onOpen;
  });

  const refreshPorts = useCallback(async () => {
    const serial = getSerial();
    if (!serial) return;
    try {
      const ports = await serial.getPorts();
      portsRef.current = ports;
      setAuthorized(ports.map((p, index) => ({ index, info: p.getInfo() })));
    } catch {
      /* sem permissão para listar: segue só com o seletor do navegador */
    }
  }, []);

  useEffect(() => {
    // Detecção só no navegador (evita divergência na hidratação).
    const s = serialSupport();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do ambiente ao montar
    setSupport(s);
    if (s.supported) void refreshPorts();
  }, [refreshPorts]);

  /** Fecha tudo na ordem certa: cancela o leitor, espera o laço sair, fecha a porta. */
  const teardown = useCallback(async () => {
    keepReading.current = false;
    const reader = readerRef.current;
    if (reader) await reader.cancel().catch(() => {});
    if (loopRef.current) await loopRef.current.catch(() => {});
    loopRef.current = null;
    const port = portRef.current;
    portRef.current = null;
    if (port) await port.close().catch(() => {});
  }, []);

  const readLoop = useCallback(async (port: SerialPortLike) => {
    const decoder = new TextDecoder();
    const buffer = new LineBuffer();
    while (keepReading.current && port.readable) {
      const reader = port.readable.getReader();
      readerRef.current = reader;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) for (const line of buffer.push(decoder.decode(value, { stream: true }))) onLineRef.current(line);
        }
      } catch (err) {
        // Erros de quadro/paridade não fecham a porta (readable volta); perda do dispositivo fecha.
        const f = friendlySerialError(err);
        setError(f.message);
        buffer.reset();
        if (!port.readable) {
          keepReading.current = false;
          setStatus("error");
        }
      } finally {
        reader.releaseLock();
        readerRef.current = null;
      }
    }
  }, []);

  const openPort = useCallback(
    async (port: SerialPortLike) => {
      setStatus("opening");
      setError(null);
      try {
        await port.open({ baudRate, bufferSize: 8192 });
      } catch (err) {
        const f = friendlySerialError(err);
        setError(f.message);
        setStatus("error");
        return;
      }
      portRef.current = port;
      setPortInfo(port.getInfo());
      keepReading.current = true;
      onOpenRef.current?.();
      setStatus("open");
      loopRef.current = readLoop(port).finally(() => {
        // O laço terminou sozinho (cabo removido, porta fechada pelo sistema).
        if (portRef.current === port && !keepReading.current) {
          void port.close().catch(() => {});
          portRef.current = null;
        }
      });
      void refreshPorts();
    },
    [baudRate, readLoop, refreshPorts],
  );

  /** Conecta: `index` usa uma porta já autorizada; sem índice abre o seletor do navegador. */
  const connect = useCallback(
    async (index?: number) => {
      const serial = getSerial();
      if (!serial) {
        setError(serialSupport().reason);
        setStatus("error");
        return;
      }
      await teardown();
      let port: SerialPortLike | undefined = index != null ? portsRef.current[index] : undefined;
      if (!port) {
        setStatus("requesting");
        try {
          port = await serial.requestPort();
        } catch (err) {
          const f = friendlySerialError(err);
          setStatus("idle");
          if (!f.silent) setError(f.message);
          return;
        }
      }
      await openPort(port);
    },
    [openPort, teardown],
  );

  const disconnect = useCallback(async () => {
    setStatus("closing");
    await teardown();
    setStatus("idle");
    setPortInfo(null);
  }, [teardown]);

  /** Envia uma linha de texto (comandos do firmware: PING, INTERVAL n). */
  const send = useCallback(async (text: string) => {
    const port = portRef.current;
    if (!port?.writable) return false;
    const writer = port.writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(text.endsWith("\n") ? text : `${text}\n`));
      return true;
    } catch {
      return false;
    } finally {
      writer.releaseLock();
    }
  }, []);

  // Cabo removido: o navegador avisa pelo evento "disconnect".
  useEffect(() => {
    const serial = getSerial();
    if (!serial) return;
    const onDisconnect = (e: Event) => {
      const target = e.target as SerialPortLike | null;
      if (target && target === portRef.current) {
        keepReading.current = false;
        portRef.current = null;
        setStatus("error");
        setError("O dispositivo foi desconectado. Confira o cabo USB e conecte de novo.");
        setPortInfo(null);
      }
      void refreshPorts();
    };
    const onConnect = () => void refreshPorts();
    serial.addEventListener("disconnect", onDisconnect);
    serial.addEventListener("connect", onConnect);
    return () => {
      serial.removeEventListener("disconnect", onDisconnect);
      serial.removeEventListener("connect", onConnect);
    };
  }, [refreshPorts]);

  // Desmontar a página fecha a porta.
  useEffect(() => () => void teardown(), [teardown]);

  // Trocar o baud rate com a porta aberta: reabre na mesma porta.
  const lastBaud = useRef(baudRate);
  useEffect(() => {
    if (lastBaud.current === baudRate) return;
    lastBaud.current = baudRate;
    const port = portRef.current;
    if (!port) return;
    void (async () => {
      await teardown();
      await openPort(port);
    })();
  }, [baudRate, openPort, teardown]);

  return {
    support,
    status,
    error,
    clearError: () => setError(null),
    portInfo,
    authorized,
    connect,
    disconnect,
    send,
    refreshPorts,
    isOpen: status === "open",
  };
}
