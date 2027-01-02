/**
 * Toca o telão junto com o relógio da apresentação. Um quadro só, copiado por quem
 * precisar: palco 3D, prévia, janela do projetor e gravação.
 */
import { drawFit, loadImage, mediaUrl, SCREEN_H, SCREEN_W, screenCanvas, type ScreenSource } from "@/features/quickbrick/shared/lib/stage3d/screen";
import type { AudioEngine } from "@/features/quickbrick/stage-map/lib/audio";
import type { ShowClock } from "@/features/quickbrick/stage-map/lib/clock";
import { layoutText, screenAt, videoTime } from "@/features/quickbrick/stage-map/lib/screen";
import type { ScreenClip, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

type Media = { el: HTMLImageElement | HTMLVideoElement | null; url: string | null; missing: boolean; wired: boolean };
const FONT = "Roboto, system-ui, sans-serif";

export class ScreenPlayer implements ScreenSource {
  readonly canvas = screenCanvas();
  private g = this.canvas.getContext("2d")!;
  private doc: ShowDoc | null = null;
  private off = false;
  private media = new Map<string, Media>();
  private listeners = new Set<() => void>();
  private on = false;
  private dead = true;
  private win: Window | null = null;
  private winListeners = new Set<() => void>();
  private stop: (() => void)[] = [];

  constructor(
    private clock: ShowClock,
    private audio: AudioEngine,
  ) {}

  /** liga ao relógio; pode ser chamado de novo depois de `dispose` */
  start() {
    if (!this.dead) return;
    this.dead = false;
    const un = this.clock.subscribe(() => this.draw());
    const off = this.clock.onEvent(() => this.draw());
    this.stop.push(() => void un(), () => void off());
    const close = () => this.win?.close();
    window.addEventListener("pagehide", close);
    this.stop.push(() => window.removeEventListener("pagehide", close));
  }

  active = () => this.on;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  setDoc(doc: ShowDoc, off: boolean) {
    this.doc = doc;
    this.off = off;
    const still = doc.stage.snapshot.screenImage;
    for (const m of [...doc.screen.filter((c) => c.blobKey), ...(still ? [still] : [])]) this.load(m);
    this.draw();
  }

  /** o arquivo deste item não está neste navegador */
  missing = (key: string) => !!this.media.get(key)?.missing;

  private load(m: { blobKey: string; mime: string; data?: string }) {
    if (this.media.has(m.blobKey)) return;
    const entry: Media = { el: null, url: null, missing: false, wired: false };
    this.media.set(m.blobKey, entry);
    (async () => {
      const url = await mediaUrl(m);
      if (!url) throw new Error("sem arquivo");
      entry.url = url;
      if (m.mime.startsWith("image/")) entry.el = await loadImage(url);
      else {
        const v = document.createElement("video");
        v.playsInline = true;
        v.preload = "auto";
        v.src = url;
        v.addEventListener("seeked", () => !this.clock.isPlaying && this.draw());
        v.addEventListener("loadeddata", () => this.draw());
        v.addEventListener("error", () => {
          entry.missing = true;
          this.draw();
        });
        entry.el = v;
      }
      if (this.media.get(m.blobKey) !== entry) this.free(entry);
      else this.draw();
    })().catch(() => {
      entry.missing = true;
      this.draw();
    });
  }

  /** o vídeo segue o relógio: só corrige quando se afasta, para não engasgar */
  private syncVideo(c: ScreenClip, m: Media, v: HTMLVideoElement, at: number) {
    const want = videoTime(c, at);
    if (want === null) {
      if (!v.paused) v.pause();
      return;
    }
    v.volume = c.volume;
    v.playbackRate = Math.max(0.1, Math.min(8, this.clock.speed));
    const drift = Math.abs(v.currentTime - want);
    if (this.clock.isPlaying) {
      if (c.volume > 0 && !m.wired) {
        m.wired = true;
        this.audio.connectMedia(v);
      }
      if (drift > (v.paused ? 0.03 : 0.25)) v.currentTime = want;
      if (v.paused) v.play().catch(() => {});
    } else {
      if (!v.paused) v.pause();
      if (drift > 0.02 && !v.seeking) v.currentTime = want;
    }
  }

  private draw() {
    if (this.dead || !this.doc) return;
    const { g } = this;
    const layers = this.off ? [] : screenAt(this.doc, this.clock.time);
    const still = this.off ? null : this.doc.stage.snapshot.screenImage;
    const used = new Set<HTMLVideoElement>();
    g.globalAlpha = 1;
    g.fillStyle = "#000";
    g.fillRect(0, 0, SCREEN_W, SCREEN_H);
    const rest = still ? this.media.get(still.blobKey)?.el : null;
    if (rest instanceof HTMLImageElement) drawFit(g, rest, rest.naturalWidth, rest.naturalHeight, "contain");
    for (const { clip, at, left, alpha } of layers) {
      g.globalAlpha = alpha;
      g.fillStyle = clip.background;
      g.fillRect(0, 0, SCREEN_W, SCREEN_H);
      const m = this.media.get(clip.blobKey);
      if (clip.kind === "text") this.text(clip.text, clip.color);
      else if (clip.kind === "countdown") {
        const s = Math.ceil(left - 1e-6);
        this.text(s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : String(s), clip.color, 420, clip.text);
      } else if (m?.missing) this.text("Arquivo não encontrado neste navegador", "#ffffff", 64, clip.name);
      else if (m?.el instanceof HTMLImageElement) drawFit(g, m.el, m.el.naturalWidth, m.el.naturalHeight, clip.fit);
      else if (m?.el instanceof HTMLVideoElement) {
        used.add(m.el);
        this.syncVideo(clip, m, m.el, at);
        if (m.el.readyState >= 2) drawFit(g, m.el, m.el.videoWidth, m.el.videoHeight, clip.fit);
      }
    }
    g.globalAlpha = 1;
    for (const m of this.media.values()) if (m.el instanceof HTMLVideoElement && !used.has(m.el) && !m.el.paused) m.el.pause();
    this.on = layers.length > 0 || !!rest;
    this.project();
    this.listeners.forEach((fn) => fn());
  }

  private text(text: string, color: string, max = 150, note = "") {
    const { g } = this;
    if (!text.trim()) return;
    const measure = (line: string, size: number) => {
      g.font = `700 ${size}px ${FONT}`;
      return g.measureText(line).width;
    };
    const { size, lines } = layoutText(text, measure, SCREEN_W * 0.86, SCREEN_H * (note ? 0.66 : 0.82), max);
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${size}px ${FONT}`;
    const y0 = SCREEN_H / 2 - ((lines.length - 1) * size * 1.18) / 2 - (note ? 30 : 0);
    lines.forEach((l, i) => g.fillText(l, SCREEN_W / 2, y0 + i * size * 1.18));
    if (note) {
      g.font = `500 44px ${FONT}`;
      g.fillText(note, SCREEN_W / 2, SCREEN_H * 0.88, SCREEN_W * 0.86);
    }
  }

  /* ------------------------------ projetor ------------------------------ */

  projecting = () => !!this.win && !this.win.closed;
  onProjector = (fn: () => void) => {
    this.winListeners.add(fn);
    return () => void this.winListeners.delete(fn);
  };

  /** janela só com o telão, para arrastar até o projetor; `false` se o navegador bloqueou */
  openProjector(): boolean {
    if (this.projecting()) {
      this.win!.focus();
      return true;
    }
    const w = window.open("", "robostage-telao", "popup,width=960,height=540");
    if (!w) return false;
    this.win = w;
    const d = w.document;
    d.title = "Telão";
    d.documentElement.lang = "pt-BR";
    d.body.replaceChildren();
    d.body.style.cssText = "margin:0;height:100vh;background:#000;display:grid;place-items:center;overflow:hidden";
    const c = d.createElement("canvas");
    c.width = SCREEN_W;
    c.height = SCREEN_H;
    c.style.cssText = "width:min(100vw,177.78vh);height:auto;display:block";
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", "Telão da apresentação");
    const tip = d.createElement("button");
    tip.textContent = "Tela cheia";
    tip.style.cssText = "position:fixed;right:16px;bottom:16px;padding:10px 16px;border:0;border-radius:8px;background:#fff;color:#111;font:600 15px system-ui,sans-serif;cursor:pointer";
    const full = () => (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {});
    tip.addEventListener("click", full);
    c.addEventListener("dblclick", full);
    d.addEventListener("fullscreenchange", () => {
      tip.style.display = d.fullscreenElement ? "none" : "";
      d.body.style.cursor = d.fullscreenElement ? "none" : "";
    });
    d.addEventListener("keydown", (e) => {
      if (e.key === " " && e.target !== tip) {
        e.preventDefault();
        this.clock.toggle();
      } else if (e.key === "f" || e.key === "F") full();
    });
    d.body.append(c, tip);
    const watch = setInterval(() => {
      if (!w.closed) return;
      clearInterval(watch);
      if (this.win === w) this.win = null;
      this.winListeners.forEach((fn) => fn());
    }, 400);
    this.stop.push(() => clearInterval(watch));
    this.project();
    this.winListeners.forEach((fn) => fn());
    return true;
  }

  private project() {
    if (!this.projecting()) return;
    this.win!.document.querySelector("canvas")?.getContext("2d")?.drawImage(this.canvas, 0, 0);
  }

  private free(m: Media) {
    if (m.el instanceof HTMLVideoElement) {
      m.el.pause();
      m.el.removeAttribute("src");
      m.el.load();
    }
    if (m.url) URL.revokeObjectURL(m.url);
  }

  dispose() {
    this.dead = true;
    this.stop.forEach((fn) => fn());
    this.stop = [];
    this.win?.close();
    this.win = null;
    this.media.forEach((m) => this.free(m));
    this.media.clear();
  }
}
