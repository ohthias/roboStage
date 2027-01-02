/// <reference lib="webworker" />
/**
 * A simulação roda aqui, fora da tela: um programa pesado não trava a página,
 * e a página pode encerrar o worker a qualquer momento.
 */
import type { FromSim, ToSim } from "./protocol";
import { Simulation, summarize, type RunSummary, type SimConfig } from "./runner";

/** tempo real que cada volta pode ocupar, ms */
const BUDGET = 12;
const TICK = 16;

let sim: Simulation | null = null;
let speed = 1;
let running = false;
let owed = 0;
let last = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const post = (m: FromSim) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

function tick() {
  timer = undefined;
  if (!sim || !running) return;
  const now = performance.now();
  // aba em segundo plano: não tenta recuperar o tempo perdido
  owed += Math.min(100, now - last) * speed;
  last = now;
  while (owed >= 5 && !sim.end && performance.now() - now < BUDGET) {
    sim.step();
    owed -= 5;
  }
  // aparelho que não acompanha a velocidade pedida anda no ritmo que consegue
  owed = Math.min(owed, 200);
  post({ type: "frame", frame: sim.frame() });
  if (sim.end) running = false;
  else timer = setTimeout(tick, TICK);
}

/** cede a vez a cada pedaço: a página mostra o andamento e pode encerrar */
function batch(config: SimConfig, seeds: number[]) {
  const results: RunSummary[] = [];
  let now: Simulation | null = null;
  const go = () => {
    try {
      const until = performance.now() + 120;
      while (performance.now() < until && results.length < seeds.length) {
        const seed = seeds[results.length];
        now ??= new Simulation({ ...config, seed });
        for (let i = 0; i < 400 && !now.end; i++) now.step();
        if (!now.end) continue;
        results.push(summarize(seed, now.frame()));
        now = null;
      }
      post({ type: "batch", results: [...results] });
      if (results.length < seeds.length) setTimeout(go);
    } catch (err) {
      post({ type: "crash", message: err instanceof Error ? err.message : String(err) });
    }
  };
  go();
}

self.onmessage = (e: MessageEvent<ToSim>) => {
  const m = e.data;
  try {
    switch (m.type) {
      case "load":
        clearTimeout(timer);
        running = false;
        owed = 0;
        sim = new Simulation(m.config);
        post({ type: "frame", frame: sim.frame() });
        break;
      case "run":
        speed = m.speed;
        if (running) break;
        running = true;
        last = performance.now();
        owed = 5;
        tick();
        break;
      case "pause":
        running = false;
        clearTimeout(timer);
        break;
      case "step":
        running = false;
        clearTimeout(timer);
        if (!sim) break;
        sim.stepStatement();
        post({ type: "frame", frame: sim.frame() });
        break;
      case "batch":
        batch(m.config, m.seeds);
        break;
      case "fail":
        sim?.declareFailure();
        break;
    }
  } catch (err) {
    running = false;
    post({ type: "crash", message: err instanceof Error ? err.message : String(err) });
  }
};
