/**
 * Áudio (Web API Audio): decodificação, forma de onda, reprodução sincronizada com
 * o relógio central, recorte não destrutivo, volume, fades e detecção opcional de batidas.
 */
import { base64ToBlob, getBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import type { AudioClip } from "@/features/quickbrick/stage-map/lib/show-types";
import type { ShowClock } from "@/features/quickbrick/stage-map/lib/clock";

export async function decodeFile(blob: Blob): Promise<AudioBuffer> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    ctx.close();
  }
}

/** picos normalizados (0..1) para desenhar a forma de onda, ~`perSecond` amostras por segundo */
export function computePeaks(buf: AudioBuffer, perSecond = 40): number[] {
  const n = Math.max(1, Math.ceil(buf.duration * perSecond));
  const ch = buf.getChannelData(0);
  const ch2 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
  const block = Math.floor(ch.length / n) || 1;
  const out: number[] = [];
  let max = 0;
  for (let i = 0; i < n; i++) {
    let peak = 0;
    for (let j = i * block; j < Math.min(ch.length, (i + 1) * block); j += 4) {
      const v = Math.abs(ch[j]) + (ch2 ? Math.abs(ch2[j]) : 0);
      if (v > peak) peak = v;
    }
    out.push(peak);
    if (peak > max) max = peak;
  }
  return out.map((v) => Math.round((max ? v / max : 0) * 1000) / 1000);
}

/**
 * Detecção de batidas por fluxo de energia (auxiliar — sempre revisável à mão).
 * Retorna instantes (s) e o BPM estimado.
 */
export function detectBeats(buf: AudioBuffer, from = 0, to = buf.duration): { beats: number[]; bpm: number | null } {
  const sr = buf.sampleRate;
  const data = buf.getChannelData(0);
  const hop = Math.floor(sr * 0.01);
  const win = hop * 2;
  const s0 = Math.floor(from * sr);
  const s1 = Math.min(data.length, Math.floor(to * sr));
  const energy: number[] = [];
  for (let i = s0; i + win < s1; i += hop) {
    let e = 0;
    for (let j = i; j < i + win; j++) e += data[j] * data[j];
    energy.push(e);
  }
  const flux = energy.map((e, i) => Math.max(0, e - (energy[i - 1] ?? e)));
  const beats: number[] = [];
  const W = 40;
  let last = -Infinity;
  for (let i = 0; i < flux.length; i++) {
    let mean = 0;
    let cnt = 0;
    for (let k = Math.max(0, i - W); k < Math.min(flux.length, i + W); k++) {
      mean += flux[k];
      cnt++;
    }
    mean /= cnt || 1;
    const t = from + (i * hop) / sr;
    if (flux[i] > mean * 2.2 && flux[i] >= (flux[i - 1] ?? 0) && flux[i] >= (flux[i + 1] ?? 0) && t - last > 0.25) {
      beats.push(Math.round(t * 1000) / 1000);
      last = t;
    }
  }
  // BPM pelo intervalo mais frequente (histograma)
  const hist = new Map<number, number>();
  for (let i = 1; i < beats.length; i++) {
    const d = beats[i] - beats[i - 1];
    if (d < 0.27 || d > 1.5) continue;
    let bpm = 60 / d;
    while (bpm < 70) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    const k = Math.round(bpm);
    hist.set(k, (hist.get(k) ?? 0) + 1);
  }
  let bpm: number | null = null;
  let best = 0;
  for (const [k, v] of hist) if (v > best) [bpm, best] = [k, v];
  return { beats, bpm };
}

/** toca os clipes da apresentação seguindo o relógio */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private playing: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  private clips: AudioClip[] = [];
  private mutedLanes = new Set<string>();
  private unsub: (() => void) | null = null;

  constructor(private clock: ShowClock) {
    this.unsub = clock.onEvent((e) => {
      if (e === "pause") this.stopAll();
      else this.restart();
    });
  }

  setClips(clips: AudioClip[], mutedLanes: Set<string>) {
    this.clips = clips;
    this.mutedLanes = mutedLanes;
    if (this.clock.isPlaying) this.restart();
  }

  private ensureCtx() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    const ctx = this.ctx;
    this.clock.setTimeSource(() => ctx.currentTime);
    return this.ctx;
  }

  /** stream de áudio para gravar vídeo */
  recordStream(): MediaStream {
    const ctx = this.ensureCtx();
    if (!this.recordDest) {
      this.recordDest = ctx.createMediaStreamDestination();
      this.master!.connect(this.recordDest);
    }
    return this.recordDest.stream;
  }

  /** som de um vídeo do telão: passa pela mesma mesa, então entra na gravação */
  connectMedia(el: HTMLMediaElement) {
    const ctx = this.ensureCtx();
    ctx.createMediaElementSource(el).connect(this.master!);
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  buffer(clip: AudioClip): Promise<AudioBuffer | null> {
    let p = this.buffers.get(clip.blobKey);
    if (!p) {
      p = (async () => {
        const blob = (await getBlob(clip.blobKey)) ?? (clip.data ? base64ToBlob(clip.data, clip.mime) : null);
        if (!blob) return null;
        const ctx = this.ensureCtx();
        return ctx.decodeAudioData(await blob.arrayBuffer());
      })().catch(() => null);
      this.buffers.set(clip.blobKey, p);
    }
    return p;
  }

  private stopAll() {
    for (const p of this.playing) {
      try {
        p.src.stop();
      } catch {
        /* já parou */
      }
      p.src.disconnect();
      p.gain.disconnect();
    }
    this.playing = [];
  }

  private async restart() {
    this.stopAll();
    if (!this.clock.isPlaying || !this.clips.length) return;
    const ctx = this.ensureCtx();
    if (ctx.state === "suspended") await ctx.resume();
    const T = this.clock.time;
    const rate = this.clock.speed;
    for (const c of this.clips) {
      if (c.muted || this.mutedLanes.has(c.lane) || c.duration <= 0) continue;
      const end = c.start + c.duration;
      if (end <= T) continue;
      const buf = await this.buffer(c);
      if (!buf || !this.clock.isPlaying) continue;
      const now = ctx.currentTime;
      const T2 = this.clock.time;
      const into = Math.max(0, T2 - c.start);
      const delay = Math.max(0, (c.start - T2) / rate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const gain = ctx.createGain();
      const t0 = now + delay;
      // fades (em tempo de relógio)
      const v = c.volume;
      gain.gain.setValueAtTime(c.fadeIn > into ? (v * into) / c.fadeIn : v, t0);
      if (c.fadeIn > into) gain.gain.linearRampToValueAtTime(v, t0 + (c.fadeIn - into) / rate);
      if (c.fadeOut > 0) {
        const fadeStart = Math.max(into, c.duration - c.fadeOut);
        gain.gain.setValueAtTime(v, t0 + (fadeStart - into) / rate);
        gain.gain.linearRampToValueAtTime(0, t0 + (c.duration - into) / rate);
      }
      src.connect(gain).connect(this.master!);
      src.start(t0, c.offset + into, Math.max(0, c.duration - into));
      this.playing.push({ src, gain });
    }
  }

  dispose() {
    this.unsub?.();
    this.stopAll();
    this.ctx?.close();
  }
}
