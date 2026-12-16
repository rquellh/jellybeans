/** The sounds, made with Web Audio. The browser only allows them after a tap or a key press. */
import { between } from './math.ts';
import type { Random } from './math.ts';

declare global {
  interface Window {
    /** Older versions of Safari have it under this name only. */
    webkitAudioContext?: typeof AudioContext;
  }
}

export interface Sound {
  /** Starts the sound if it is not running. Call it from a tap or a key press. */
  unlock: () => void;
  setMuted: (muted: boolean) => void;
  /** A bean of this radius landed. */
  land: (radius: number) => void;
  /** The count reached this number. `slow`: one of the last few, called out one at a time. */
  count: (shown: number, target: number, slow: boolean) => void;
  lastSeconds: () => void;
  timeUp: () => void;
  /** More notes for a better score, out of 100. */
  chime: (score: number) => void;
}

interface Output {
  context: AudioContext;
  volume: GainNode;
}

interface Note {
  frequency: number;
  seconds: number;
  volume: number;
  type?: OscillatorType;
  /** Seconds from now. */
  delay?: number;
  /** The pitch slides to this many times the frequency. */
  slide?: number;
}

const VOLUME = 0.5;
/** The fewest milliseconds between two beans heard landing. */
const LAND_GAP = 24;
const CHIME = [392, 494, 587, 784, 988, 1175];

function chimeLength(score: number): number {
  if (score >= 98) {
    return 6;
  }
  if (score >= 85) {
    return 5;
  }
  if (score >= 60) {
    return 4;
  }
  return score >= 30 ? 3 : 2;
}

export function createSound(random: Random): Sound {
  let output: Output | null = null;
  let isMuted = false;
  let lastLanding = 0;

  function play({ frequency, seconds, volume, type = 'sine', delay = 0, slide = 1 }: Note): void {
    if (!output || isMuted || output.context.state !== 'running') {
      return;
    }
    const { context } = output;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slide !== 1) {
      oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, start + seconds);
    }
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0005, start + seconds);
    oscillator.connect(gain).connect(output.volume);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function open(): Output {
    const context = new (window.AudioContext ?? window.webkitAudioContext)();
    const volume = context.createGain();
    volume.gain.value = isMuted ? 0 : VOLUME;
    volume.connect(context.destination);
    return { context, volume };
  }

  return {
    unlock() {
      try {
        output ??= open();
        if (output.context.state !== 'running') {
          output.context.resume().catch(() => {
            // Not allowed yet: the next tap tries again.
          });
        }
      } catch {
        output = null; // No audio here: the game is silent.
      }
    },

    setMuted(muted) {
      isMuted = muted;
      if (output) {
        output.volume.gain.value = muted ? 0 : VOLUME;
      }
    },

    land(radius) {
      const now = performance.now();
      if (now - lastLanding < LAND_GAP) {
        return;
      }
      lastLanding = now;
      play({
        frequency: between(random, 1300, 2900) * (8 / radius) ** 0.4, // smaller beans sound higher
        seconds: between(random, 0.025, 0.05),
        volume: between(random, 0.1, 0.26),
        type: 'triangle',
        slide: 0.55,
      });
    },

    count(shown, target, slow) {
      if (shown > target) {
        // Past the target, the pitch falls.
        const frequency = Math.max(150, 420 - (260 * (shown - target)) / target);
        play({ frequency, seconds: 0.07, volume: 0.16, type: 'square', slide: 0.8 });
      } else {
        // Two octaves up on the way to the target.
        const frequency = 300 * 2 ** ((2 * shown) / target);
        play({
          frequency,
          seconds: slow ? 0.16 : 0.05,
          volume: slow ? 0.3 : 0.16,
          type: 'triangle',
        });
      }
    },

    lastSeconds() {
      play({ frequency: 880, seconds: 0.08, volume: 0.25 });
    },

    timeUp() {
      play({ frequency: 330, seconds: 0.35, volume: 0.3, type: 'triangle', slide: 0.6 });
    },

    chime(score) {
      for (const [i, frequency] of CHIME.slice(0, chimeLength(score)).entries()) {
        const delay = i * 0.085;
        play({ frequency, seconds: 0.9, volume: 0.24, delay });
        play({ frequency: frequency * 2, seconds: 0.5, volume: 0.07, delay });
      }
    },
  };
}
