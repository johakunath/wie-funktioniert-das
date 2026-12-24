/** Two octaves from the c in the middle of a piano (c1) up to c3: 15 white and 10 black keys. */
export const NOTES = 25;
export const A1 = 440;
/** c1 lies nine half tones below the a of 440 hertz. */
export const pitch = (note: number): number => A1 * 2 ** ((note - 9) / 12);
const BLACK = [1, 3, 6, 8, 10];
export const isBlack = (note: number): boolean => BLACK.includes(note % 12);
export const WHITES = Array.from({ length: NOTES }, (_, n) => n).filter((n) => !isBlack(n));

/** Sounding length of the strings, metres: nearly half for each octave. */
export const stringLength = (note: number): number => 0.55 * 2 ** ((-note / 12) * 0.9);

// Lever arms in metres, seen from the side. +z goes away from the player, y up.
export const KEY = { dip: 0.01, pin: 0.205, pilot: 0.335 } as const;
export const LIFTER = { pivot: 0.4, height: 0.045 } as const;
export const HAMMER = { pivot: 0.372, height: 0.118, long: 0.14, reach: 0.053, rest: 0.32 } as const;
/** The key lets the hammer go when it is this far down, and the hammer then still has this share of its way to fly. */
export const LET_GO = { key: 0.85, way: 0.06 } as const;
export const TRAVEL = HAMMER.long * HAMMER.rest;

export const keyAngle = (key: number): number => (key * KEY.dip) / KEY.pin;
/** The back end of the key lifts the lifter. */
export const lifterAngle = (key: number): number => ((KEY.pilot - KEY.pin) * keyAngle(key)) / (LIFTER.pivot - KEY.pilot);
/** The jack stands on the lifter and pushes this close to the hammer's pivot: the small arm makes the big way. */
export const JACK = ((): number => {
  // Solve for the arm that brings the hammer exactly to the place where it is let go.
  let arm = 0.012;
  for (let i = 0; i < 40; i++) arm = ((LIFTER.pivot - HAMMER.pivot + arm) * lifterAngle(LET_GO.key)) / ((1 - LET_GO.way) * HAMMER.rest);
  return arm;
})();
/** Where the jack holds the hammer, 0 at rest and 1 at the string. */
export const driven = (key: number): number => ((LIFTER.pivot - HAMMER.pivot + JACK) * lifterAngle(key)) / JACK / HAMMER.rest;

export interface Note {
  /** Where the finger was at the last picture. */
  aim: number;
  key: number;
  hammer: number;
  speed: number;
  /** The jack has slipped out from under the hammer. */
  free: boolean;
  caught: boolean;
  /** Has struck since the key went down. */
  struck: boolean;
  /** How strongly the string trembles, and what the damper has left of the sound. */
  ring: number;
  level: number;
  hits: number;
  power: number;
}
export interface Piano {
  notes: Note[];
  /** Pedal: 0 up, 1 down, all dampers off. */
  pedal: number;
}

export const parked = (): Piano => ({
  notes: Array.from({ length: NOTES }, () => ({ aim: 0, key: 0, hammer: 0, speed: 0, free: false, caught: false, struck: false, ring: 0, level: 0, hits: 0, power: 0 })),
  pedal: 0,
});

export interface Hand {
  /** How far down each key is wanted, 0 to 1. */
  keys: readonly number[];
  pedal: boolean;
  /** Experiment: the jack does not slip out, the hammer is pressed against the string. */
  sticks: boolean;
}

/** Fall of the hammer, in ways a second squared, and the fastest a key goes down. */
const FALL = 90;
const FASTEST = 22;
/** Where the hammer is caught while the key stays down. */
export const CATCH = 0.66;
/** Seconds until about a third of the tone is left: high strings are quicker. */
export const lasts = (note: number): number => 1.7 * 2 ** (-note / 24);
/** How far the damper is off the string. */
export const lifted = (key: number, pedal: number): number => Math.max(pedal, Math.min(1, Math.max(0, (key - 0.35) / 0.4)));

const STEP = 1 / 960;
export function step(now: Piano, dt: number, hand: Hand): Piano {
  const parts = Math.max(1, Math.round(dt / STEP));
  const t = dt / parts;
  const pedal = now.pedal + Math.sign((hand.pedal ? 1 : 0) - now.pedal) * Math.min(Math.abs((hand.pedal ? 1 : 0) - now.pedal), dt / 0.15);
  const notes = now.notes.map((old, i): Note => {
    const to = hand.keys[i] ?? 0;
    if (to === 0 && old.aim === 0 && old.key === 0 && old.hammer === 0 && old.ring === 0) return old;
    const n = { ...old, aim: to };
    for (let k = 0; k < parts; k++) {
      // The finger moves on evenly between two pictures.
      const want = old.aim + ((to - old.aim) * (k + 1)) / parts;
      const push = (key: number): number => (hand.sticks ? Math.min(1, driven(key) / driven(0.96)) : driven(Math.min(key, LET_GO.key)));
      const pushed = push(n.key);
      const move = Math.min(FASTEST, Math.max(-FASTEST, (want - n.key) / 0.018)) * t;
      n.key = Math.abs(want - n.key) < 1e-4 ? want : n.key + move;
      if (n.key < 0.08) n.free = n.caught = n.struck = false;
      if (!n.free) {
        const held = push(n.key);
        if (n.key >= LET_GO.key && !hand.sticks) n.free = true;
        if (held >= n.hammer) {
          // The jack pushes: from here on the hammer is as fast as the jack.
          n.speed = Math.max(n.speed, (held - pushed) / t);
          n.hammer = held - n.speed * t;
          if (held >= 1 && !n.struck) hit(n);
          if (held >= 1) n.speed = 0;
        }
      }
      if (n.caught) {
        n.speed = 0;
        if (n.key < 0.5) n.caught = false;
      } else {
        const before = n.hammer;
        n.hammer += n.speed * t;
        n.speed -= FALL * t;
        if (n.hammer >= 1 && before < 1) {
          if (!hand.sticks || !n.struck) hit(n);
          n.hammer = 1;
          n.speed *= hand.sticks ? 0 : -0.35;
        }
        if (n.free && n.speed < 0 && n.key > 0.6 && before > CATCH && n.hammer <= CATCH) {
          n.hammer = CATCH;
          n.caught = true;
        }
        if (n.hammer <= 0) n.hammer = n.speed = 0;
      }
      const off = lifted(n.key, pedal);
      // Felt on the string, from the damper or from a hammer that stays: the tone is gone at once.
      const choke = (1 - off) * 16 + (hand.sticks && n.hammer > 0.995 ? 45 : 0);
      n.level *= Math.exp(-choke * t);
      n.ring *= Math.exp(-(choke + 1 / lasts(i)) * t);
    }
    if (n.ring < 0.004) n.ring = n.level = 0;
    return n;
  });
  return { notes, pedal };
}

function hit(n: Note): void {
  n.power = Math.min(1, Math.max(0.12, Math.abs(n.speed) / 20));
  n.ring = Math.max(n.ring, n.power ** 0.6);
  n.level = 1;
  n.struck = true;
  n.hits++;
}

export const calm = (p: Piano): boolean => p.notes.every((n) => n.ring === 0 && n.speed === 0) && (p.pedal === 0 || p.pedal === 1);
