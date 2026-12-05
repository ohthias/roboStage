/**
 * Arquivos demonstrativos (fictícios) para experimentar o DebugDeck:
 * um robotControllerLog no formato threadtime e uma telemetria CSV da
 * mesma sessão. Gerados de forma determinística (mesma saída sempre).
 */

export const DEMO_LOG_NAME = "demo-robotControllerLog.txt";
export const DEMO_CSV_NAME = "demo-telemetria-teleop.csv";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const DAY = "12-04";
/** ms desde 00:00 → "12-04 HH:MM:SS.mmm" */
function stamp(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${DAY} ${pad(h)}:${pad(m)}:${pad(s)}.${pad(Math.floor(ms % 1000), 3)}`;
}

const at = (h: number, m: number, s: number, ms = 0) => ((h * 60 + m) * 60 + s) * 1000 + ms;

/** Janela da queda de tensão e das falhas de comunicação (usada pelos dois arquivos). */
const BROWNOUT = [at(14, 4, 9, 400), at(14, 4, 16, 800)] as const;

export function demoLog(): string {
  const r = rng(42);
  const lines: string[] = ["=== RoboStage DebugDeck · arquivo demonstrativo com dados fictícios ==="];
  const PID = 2817;
  const log = (ms: number, tid: number, lv: string, tag: string, msg: string) => lines.push(`${stamp(ms)}  ${PID}  ${tid} ${lv} ${tag}: ${msg}`);

  let t = at(14, 2, 0, 112);
  log(t, PID, "I", "FtcRobotControllerActivity", "******************** STARTING ROBOT CONTROLLER ********************");
  log((t += 180), PID, "I", "RobotCore", "Robot Controller version 10.1 (demo)");
  log((t += 420), 2850, "I", "LynxUsb", "USB device attached: Control Hub Portal (demo)");
  log((t += 35), 2850, "I", "LynxModule", "Control Hub (module #173) firmware 1.8.2");
  log((t += 30), 2850, "I", "LynxModule", "Expansion Hub (module #2) firmware 1.8.2");
  log((t += 600), PID, "I", "RobotCore", "active configuration: CompBot");

  // Autônomo com nome de servo errado no hardwareMap
  t = at(14, 2, 31, 40);
  log(t, 2911, "I", "RobotCore", "******************** START - OPMODE /Auto Azul/ ********************");
  log((t += 210), 2911, "E", "RobotCore", 'java.lang.IllegalArgumentException: Unable to find a hardware device with name "garraServo" and type Servo');
  log(t, 2911, "E", "RobotCore", "    at com.qualcomm.robotcore.hardware.HardwareMap.get(HardwareMap.java:282)");
  log(t, 2911, "E", "RobotCore", "    at org.firstinspires.ftc.teamcode.AutoAzul.runOpMode(AutoAzul.java:41)");
  log(t, 2911, "E", "RobotCore", "    at com.qualcomm.robotcore.eventloop.opmode.LinearOpMode$LinearOpModeHelper$1.run(LinearOpMode.java:316)");
  log((t += 20), 2911, "W", "RobotCore", "User code threw an uncaught exception: IllegalArgumentException");
  log((t += 130), 2911, "I", "RobotCore", "******************** STOP - OPMODE /Auto Azul/ ********************");

  // TeleOp
  t = at(14, 2, 58, 500);
  log(t, 2911, "I", "RobotCore", "******************** START - OPMODE /TeleOp Principal/ ********************");
  log((t += 90), 2911, "I", "IMU", "IMU initialized (BHI260AP, logo UP, usb FORWARD)");
  log((t += 40), 2911, "D", "TeleOpPrincipal", "init concluído em 412 ms");
  for (let ms = at(14, 3, 0); ms < at(14, 5, 30); ms += 2000 + Math.floor(r() * 1500)) {
    const inBrownout = ms >= BROWNOUT[0] - 3000 && ms <= BROWNOUT[1] + 2000;
    log(ms, 2911, "V", "TeleOpPrincipal", inBrownout ? "intake + elevador em potência máxima" : r() < 0.5 ? "drive ativo" : "garra aberta");
    if (r() < 0.12) log(ms + 7, 2860, "I", "Choreographer", `Skipped ${30 + Math.floor(r() * 40)} frames!  The application may be doing too much work on its main thread.`);
  }
  for (let ms = BROWNOUT[0], i = 0; ms < BROWNOUT[1]; ms += 700 + Math.floor(r() * 500), i++) {
    log(ms, 2850, "W", "LynxModule", "Problem communicating with Expansion Hub (module #2): LynxNackException");
    if (i % 2 === 1) log(ms + 160, 2850, "E", "LynxModule", "Expansion Hub (module #2) is not responding");
  }
  log(BROWNOUT[0] + 900, 2911, "W", "RobotCore", "Low battery voltage detected (Expansion Hub)");
  log(BROWNOUT[1] + 300, 2850, "I", "LynxModule", "Expansion Hub (module #2) communication restored");
  log(at(14, 4, 52, 10), 2870, "W", "UvcApi", "Webcam 1: frame timed out after 500 ms");
  log(at(14, 5, 30, 200), 2911, "I", "RobotCore", "******************** STOP - OPMODE /TeleOp Principal/ ********************");
  log(at(14, 5, 30, 260), 2911, "D", "TeleOpPrincipal", "loop médio: 21 ms");

  // ordena pelo horário mantendo stack traces juntos (já estão em ordem por bloco)
  const header = lines.shift()!;
  const keyed = lines.map((l, i) => ({ l, i, k: l.slice(0, 18) }));
  keyed.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i));
  return [header, ...keyed.map((x) => x.l)].join("\n") + "\n";
}

export function demoCsv(): string {
  const r = rng(7);
  const head = ["timestamp", "Bateria (V)", "Corrente total (A)", "Potência FL", "Potência FR", "Velocidade FL (tps)", "Encoder FL (ticks)", "Heading (°)", "Temperatura motor (°C)", "Loop (ms)"];
  const rows = [head.join(",")];
  let enc = 0;
  let heading = 0;
  let temp = 31;
  for (let ms = at(14, 3, 0); ms <= at(14, 5, 30); ms += 50) {
    const phase = (ms - at(14, 3, 0)) / 1000;
    const brown = ms >= BROWNOUT[0] && ms <= BROWNOUT[1];
    const heavy = ms >= BROWNOUT[0] - 3000 && ms <= BROWNOUT[1] + 2000;
    const power = heavy ? 0.95 : Math.max(-1, Math.min(1, Math.sin(phase / 3.1) * 0.7 + (r() - 0.5) * 0.15));
    const powerR = heavy ? 0.92 : Math.max(-1, Math.min(1, Math.sin(phase / 3.1 + 0.4) * 0.7 + (r() - 0.5) * 0.15));
    const current = Math.abs(power) * 9 + Math.abs(powerR) * 9 + (heavy ? 6 : 1) + r() * 0.6;
    const volts = brown ? 9.4 + r() * 0.8 : 12.9 - phase * 0.004 - current * 0.06 + (r() - 0.5) * 0.05;
    const vel = brown ? power * 1100 * (0.4 + r() * 0.3) : power * 2400 + (r() - 0.5) * 60;
    enc += Math.round(vel * 0.05);
    heading = (heading + (power - powerR) * 4 + 540) % 360 - 180;
    temp += heavy ? 0.03 : -0.002;
    const loop = brown ? 55 + r() * 40 : 17 + r() * 6;
    rows.push(
      [stamp(ms), volts.toFixed(2), current.toFixed(2), power.toFixed(3), powerR.toFixed(3), vel.toFixed(0), enc, heading.toFixed(1), temp.toFixed(1), loop.toFixed(1)].join(","),
    );
  }
  return rows.join("\n") + "\n";
}
