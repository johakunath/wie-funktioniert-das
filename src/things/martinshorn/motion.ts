import type { P2 } from '../../engine/kit';

/** Speed of sound in air at 20 degrees, metres a second. */
export const SOUND = 343;
/** The two tones make a pure fourth, 3 to 4. Each one comes from a pair of horns that are not quite the same. */
export const TONES = [
  { hz: 440, twin: 443 },
  { hz: (440 * 4) / 3, twin: (443 * 4) / 3 },
] as const;
export type Which = 0 | 1;
/** Radius of the opening of a trumpet, metres. */
export const MOUTH = 0.062;

/** How long a cone must be for this tone: half a wave, less the bit of air that swings along in front of the opening. */
export const long = (hz: number): number => SOUND / (2 * hz) - 0.6 * MOUTH;

/** The trembling is shown so many times slower than it is. */
export const SLOWER = 100;
/** In the picture the waves in the air lie so many times closer together. */
export const CLOSER = 6;
/** Speed of a wave in the picture, metres a second. */
export const WAVE = SOUND / SLOWER / CLOSER;
/** Distance from one wave to the next in the picture, metres. */
export const apart = (hz: number): number => WAVE / (hz / SLOWER);

/** One tone of the signal, seconds. */
export const TONE = 0.75;

// --- pump: crank, rod, piston. Metres ------------------------------------------
export const PUMP = { crank: 0.015, rod: 0.05, bore: 0.026, turns: 4 } as const;
/** Height of the piston pin above the middle of the crank. */
export const pistonAt = (angle: number): number => PUMP.crank * Math.cos(angle) + Math.sqrt(PUMP.rod ** 2 - (PUMP.crank * Math.sin(angle)) ** 2);
/** End of the crank as [x, y]. */
export const crankAt = (angle: number): P2 => [PUMP.crank * Math.sin(angle), PUMP.crank * Math.cos(angle)];

// --- the horn ------------------------------------------------------------------

export interface Horn {
  /** Which tones are still to come, and how long the first one still sounds. */
  notes: Which[];
  left: number;
  /** Speed of the pump, 0 to 1, and the angle of its crank. */
  motor: number;
  angle: number;
  /** How far each valve is open and how much air presses in each horn, 0 to 1. */
  valve: [number, number];
  air: [number, number];
  /** How strongly each disc trembles, 0 to 1, and where in its swing it is. */
  swing: [number, number];
  phase: [number, number];
  /** The clamp on the discs, 0 to 1. */
  clamp: number;
}

export const parked = (): Horn => ({ notes: [], left: 0, motor: 0, angle: 2.4, valve: [0, 0], air: [0, 0], swing: [0, 0], phase: [0, 0], clamp: 0 });

export const play = (s: Horn, notes: Which[]): Horn => ({ ...s, notes, left: TONE });

/** Held by the clamp, the disc stays a little open. */
export const HELD = 0.4;
/** Below this pressure the disc stays on its seat. */
export const LEAST = 0.3;

/** How far the middle of the disc is off its seat, 0 to 1. It touches the seat once in every swing. */
export const lift = (s: Horn, i: Which): number => Math.max(s.swing[i] * (0.5 - 0.5 * Math.cos(s.phase[i])), HELD * s.clamp);

/** Air that rushes past the clamped discs, 0 to 1. */
export const hiss = (s: Horn): number => s.clamp * Math.max(...s.air);

const near = (now: number, to: number, dt: number, time: number): number => {
  const next = to + (now - to) * Math.exp(-dt / time);
  return Math.abs(next - to) < 0.002 ? to : next;
};
const pair = (f: (i: Which) => number): [number, number] => [f(0), f(1)];

/** One moment further. `held` keeps the clamp on, `hold` lets one tone sound without end (for the ride). */
export function step(now: Horn, dt: number, held = false, hold: Which | null = null): Horn {
  let { notes, left } = now;
  left -= dt;
  while (notes.length && left <= 0) {
    notes = notes.slice(1);
    left += TONE;
  }
  if (!notes.length) left = 0;
  const sounding = hold ?? notes[0] ?? null;
  const motor = near(now.motor, sounding === null ? 0 : 1, dt, sounding === null ? 0.25 : 0.06);
  const valve = pair((i) => near(now.valve[i], sounding === i ? 1 : 0, dt, 0.02));
  // The pressure comes through the valve and leaves through the horn.
  const air = pair((i) => near(now.air[i], valve[i] * motor, dt, 0.035));
  const clamp = near(now.clamp, held ? 1 : 0, dt, 0.18);
  const swing = pair((i) => near(now.swing[i], clamp > 0.3 || air[i] < LEAST ? 0 : air[i], dt, 0.03));
  const phase = pair((i) => (swing[i] ? (now.phase[i] + ((2 * Math.PI * TONES[i].hz) / SLOWER) * dt) % (2 * Math.PI) : 0));
  return { notes, left, motor, angle: now.angle + motor * PUMP.turns * 2 * Math.PI * dt, valve, air, swing, phase, clamp };
}

/** What comes out of a horn, remembered for a while: a wave needs time to get anywhere. */
export class Echo {
  private static readonly RATE = 120;
  private readonly past = new Float32Array(360);
  private head = 0;
  private rest = 0;
  /** Seconds since something came last. */
  quiet = 99;

  add(value: number, dt: number): void {
    this.quiet = Math.abs(value) > 0.004 ? 0 : this.quiet + dt;
    this.rest += dt * Echo.RATE;
    while (this.rest >= 1) {
      this.rest -= 1;
      this.head = (this.head + 1) % this.past.length;
      this.past[this.head] = value;
    }
  }
  /** What left the horn this many seconds ago. */
  ago(seconds: number): number {
    const back = seconds * Echo.RATE;
    if (back < 0 || back > this.past.length - 2) return 0;
    const i = Math.floor(back);
    const at = (k: number): number => this.past[(this.head - k + 2 * this.past.length) % this.past.length];
    return at(i) + (at(i + 1) - at(i)) * (back - i);
  }
}
