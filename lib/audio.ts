export type SoundType = "start" | "warning" | "end" | "tick" | "go" | "cycle" | "fail" | "goal";

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;

const getAudioContext = () => {
  if (typeof window === "undefined") return null;

  const AudioContextClass =
    window.AudioContext ||
    (window as AudioWindow).webkitAudioContext;

  if (!AudioContextClass) return null;

  if (!audioContext || audioContext.state === "closed") {
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.6;

    const compressor = audioContext.createDynamicsCompressor();

    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  return audioContext;
};

interface ToneOptions {
  frequency: number;
  endFrequency?: number;
  time: number;
  duration: number;
  volume?: number;
  type?: OscillatorType;
  attack?: number;
}

const createTone = (
  ctx: AudioContext,
  {
    frequency,
    endFrequency,
    time,
    duration,
    volume = 0.15,
    type = "sine",
    attack = 0.008,
  }: ToneOptions
) => {
  if (!masterGain) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const attackTime = Math.min(attack, duration / 2);

  osc.type = type;

  osc.frequency.setValueAtTime(frequency, time);

  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      endFrequency,
      time + duration
    );
  }

  // Envelope suave para evitar estalos.
  gain.gain.setValueAtTime(0.0001, time);

  gain.gain.exponentialRampToValueAtTime(
    Math.max(volume, 0.0001),
    time + attackTime
  );

  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    time + duration
  );

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(time);
  osc.stop(time + duration + 0.01);

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
};

export const playSound = (type: SoundType): void => {
  const ctx = getAudioContext();

  if (!ctx) return;

  const play = () => {
    const now = ctx.currentTime + 0.015;

    const tone = (options: ToneOptions) =>
      createTone(ctx, options);

    switch (type) {
      // START — Stage Countdown
      // Contagem regressiva com ativação eletrônica.
      case "start": {
        const frequencies = [392, 440, 523.25];

        frequencies.forEach((frequency, index) => {
          const time = now + index * 0.5;

          tone({
            frequency,
            time,
            duration: 0.18,
            type: "triangle",
            volume: 0.32,
          });

          tone({
            frequency: frequency * 2,
            time,
            duration: 0.08,
            type: "sine",
            volume: 0.12,
          });
        });

        // Acorde de lançamento.
        [659.25, 880, 1046.5, 1318.51].forEach(
          (frequency, index) => {
            tone({
              frequency,
              time: now + 1.5 + index * 0.055,
              duration: 0.65,
              type: "triangle",
              volume: 0.19,
            });
          }
        );

        // Reforço grave de ativação.
        tone({
          frequency: 160,
          endFrequency: 80,
          time: now + 1.5,
          duration: 0.3,
          type: "sine",
          volume: 0.22,
        });

        break;
      }

      // WARNING — Critical Pulse
      // Alerta duplo de telemetria.
      case "warning": {
        [0, 0.22].forEach((offset, index) => {
          tone({
            frequency: index === 0 ? 740 : 880,
            endFrequency: index === 0 ? 620 : 740,
            time: now + offset,
            duration: 0.17,
            type: "square",
            volume: 0.13,
          });

          tone({
            frequency: 220,
            time: now + offset,
            duration: 0.12,
            type: "triangle",
            volume: 0.17,
          });
        });

        break;
      }

      // END — Match Shutdown
      // Encerramento grave e inconfundível.
      case "end": {
        tone({
          frequency: 180,
          endFrequency: 95,
          time: now,
          duration: 0.85,
          type: "sawtooth",
          volume: 0.22,
        });

        tone({
          frequency: 90,
          endFrequency: 55,
          time: now,
          duration: 1.05,
          type: "sine",
          volume: 0.28,
        });

        [392, 293.66, 196].forEach(
          (frequency, index) => {
            tone({
              frequency,
              time: now + index * 0.2,
              duration: 0.35,
              type: "triangle",
              volume: 0.19,
            });
          }
        );

        break;
      }

      // GO — Robot Activation
      // Transição rápida e ascendente.
      case "go": {
        [440, 659.25, 880, 1174.66].forEach(
          (frequency, index) => {
            tone({
              frequency,
              time: now + index * 0.055,
              duration: 0.25,
              type: "triangle",
              volume: 0.22,
            });
          }
        );

        tone({
          frequency: 220,
          endFrequency: 440,
          time: now,
          duration: 0.24,
          type: "sine",
          volume: 0.22,
        });

        break;
      }

      // CYCLE — Lap Mark
      // Bipe curto e brilhante de volta registrada (cronômetro esportivo).
      case "cycle": {
        tone({
          frequency: 1318.51,
          time: now,
          duration: 0.09,
          type: "triangle",
          volume: 0.22,
          attack: 0.003,
        });

        tone({
          frequency: 1760,
          time: now + 0.06,
          duration: 0.12,
          type: "sine",
          volume: 0.14,
          attack: 0.003,
        });

        break;
      }

      // FAIL — Miss Buzz
      // Zumbido grave e descendente, curto para não atrapalhar o próximo ciclo.
      case "fail": {
        tone({
          frequency: 220,
          endFrequency: 150,
          time: now,
          duration: 0.22,
          type: "square",
          volume: 0.12,
        });

        tone({
          frequency: 110,
          endFrequency: 80,
          time: now,
          duration: 0.26,
          type: "sine",
          volume: 0.2,
        });

        break;
      }

      // GOAL — Target Hit
      // Arpejo ascendente rápido: volta registrada dentro da meta.
      case "goal": {
        [987.77, 1318.51, 1975.53].forEach((frequency, index) => {
          tone({
            frequency,
            time: now + index * 0.06,
            duration: 0.16,
            type: "triangle",
            volume: 0.2,
            attack: 0.003,
          });
        });

        break;
      }

      // TICK — Digital Clock
      // Clique eletrônico de precisão.
      case "tick": {
        tone({
          frequency: 1600,
          endFrequency: 950,
          time: now,
          duration: 0.035,
          type: "sine",
          volume: 0.15,
          attack: 0.002,
        });

        tone({
          frequency: 400,
          endFrequency: 180,
          time: now,
          duration: 0.025,
          type: "triangle",
          volume: 0.08,
          attack: 0.002,
        });

        break;
      }
    }
  };

  if (ctx.state === "running") {
    play();
  } else {
    void ctx.resume().then(play).catch(() => {
      // O navegador pode bloquear áudio sem interação.
    });
  }
};

// Controle global de volume: 0 a 1.
export const setSoundVolume = (volume: number) => {
  if (!audioContext || !masterGain) return;

  masterGain.gain.setTargetAtTime(
    Math.max(0, Math.min(1, volume)),
    audioContext.currentTime,
    0.025
  );
};

// Liberação do áudio mediante interação do usuário.
export const unlockAudio = async () => {
  const ctx = getAudioContext();

  if (ctx && ctx.state === "suspended") {
    await ctx.resume();
  }
};