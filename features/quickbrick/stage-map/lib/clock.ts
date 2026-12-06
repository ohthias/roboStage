/**
 * Relógio central da simulação. O tempo vem de uma fonte contínua (AudioContext
 * quando há áudio, senão performance.now) — nunca da contagem de quadros — então
 * áudio, movimentos, ações e keyframes ficam sincronizados mesmo com quedas de FPS.
 */
export type ClockListener = () => void;

export class ShowClock {
  private t = 0;
  private playing = false;
  private rate = 1;
  private baseWall = 0;
  private baseT = 0;
  private raf = 0;
  private listeners = new Set<ClockListener>();
  private eventListeners = new Set<(e: "play" | "pause" | "seek" | "rate") => void>();
  /** região de reprodução [início, fim] em segundos globais */
  range: { start: number; end: number } = { start: 0, end: 0 };
  loop = false;
  timeSource: () => number = () => performance.now() / 1000;
  /** chamado ao chegar no fim (sem loop) */
  onEnd: (() => void) | null = null;
  private snapshot = { t: 0, playing: false, rate: 1 };

  subscribe = (fn: ClockListener) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  onEvent(fn: (e: "play" | "pause" | "seek" | "rate") => void) {
    this.eventListeners.add(fn);
    return () => this.eventListeners.delete(fn);
  }
  getSnapshot = () => this.snapshot;

  private emit() {
    this.snapshot = { t: this.t, playing: this.playing, rate: this.rate };
    for (const l of this.listeners) l();
  }
  private event(e: "play" | "pause" | "seek" | "rate") {
    for (const l of this.eventListeners) l(e);
  }

  get time() {
    return this.t;
  }
  get isPlaying() {
    return this.playing;
  }
  get speed() {
    return this.rate;
  }

  private now() {
    return this.playing ? this.baseT + (this.timeSource() - this.baseWall) * this.rate : this.t;
  }

  play() {
    if (this.playing) return;
    if (this.t >= this.range.end - 1e-3 || this.t < this.range.start) this.t = this.range.start;
    this.baseT = this.t;
    this.baseWall = this.timeSource();
    this.playing = true;
    this.event("play");
    this.emit();
    const tick = () => {
      if (!this.playing) return;
      let nt = this.now();
      if (nt >= this.range.end) {
        if (this.loop && this.range.end > this.range.start) {
          nt = this.range.start + ((nt - this.range.start) % (this.range.end - this.range.start));
          this.baseT = nt;
          this.baseWall = this.timeSource();
          this.t = nt;
          this.event("seek");
        } else {
          this.t = this.range.end;
          this.playing = false;
          this.event("pause");
          this.emit();
          this.onEnd?.();
          return;
        }
      }
      this.t = nt;
      this.emit();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause() {
    if (!this.playing) return;
    this.t = this.now();
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.event("pause");
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(t: number) {
    this.t = Math.max(0, t);
    if (this.playing) {
      this.baseT = this.t;
      this.baseWall = this.timeSource();
    }
    this.event("seek");
    this.emit();
  }

  setRate(r: number) {
    if (this.playing) {
      this.baseT = this.now();
      this.baseWall = this.timeSource();
    }
    this.rate = r;
    this.event("rate");
    this.emit();
  }

  /** troca a fonte de tempo sem saltos */
  setTimeSource(fn: () => number) {
    const cur = this.now();
    this.timeSource = fn;
    if (this.playing) {
      this.baseT = cur;
      this.baseWall = fn();
    }
  }

  setRange(start: number, end: number) {
    this.range = { start, end };
  }

  setLoop(v: boolean) {
    this.loop = v;
  }

  setOnEnd(fn: (() => void) | null) {
    this.onEnd = fn;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.listeners.clear();
    this.eventListeners.clear();
  }
}
