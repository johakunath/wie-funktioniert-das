import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/** Music box. Millimetres, seconds, radians. The front of the drum moves up, `phase` counts its turning. */

/** Tuned steel tongues, from low to high. Notes that come quickly one after another have two. */
export const COMB = ['C4', 'F4', 'G4', 'C5', 'C5', 'D5', 'D5', 'E5', 'E5', 'F5', 'F5', 'G5', 'G5', 'A5', 'A5', 'C6', 'E6', 'G6'] as const;
export type Note = (typeof COMB)[number];
const HALF = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0 } as const;
export const hertz = (n: Note): number => 440 * 2 ** ((HALF[n[0] as keyof typeof HALF] + 12 * (Number(n[1]) - 4)) / 12);
export const TINES = COMB.length;
export const PITCH = 3;
/** Place of a tongue along the drum, the low ones on the left of the picture (+x). */
export const tineX = (i: number): number => (TINES / 2 - 0.5 - i) * PITCH;
/** A bar of steel sounds an octave lower when it is 1.4 times as long. The lowest ones are kept short by a drop of lead. */
export const LONGEST = 25;
export const lengthOf = (i: number): number => Math.min(LONGEST, 13 * Math.sqrt(hertz('G6') / hertz(COMB[i])));
export const leaded = (i: number): boolean => lengthOf(i) >= LONGEST;

export const DRUM = 13;
export const PIN = 1.1;
/** How far a pin lifts a tongue before it slips off. */
export const LIFT = 1.2;
const REACH = DRUM + PIN;
/** From the axis of the drum to the tips of the comb. */
export const TIPS = Math.sqrt(REACH ** 2 - LIFT ** 2);
/** A pin touches the tongue at the height of the axis and lets go this much later. */
export const LET_GO = Math.asin(LIFT / REACH);

// --- songs ----------------------------------------------------------------------------------------------------------
/** Melody as note and length. Afterwards the low notes with the beat on which they come. */
type Song = { beats: number; tune: string; low: string };
const SONGS: Song[] = [
  { // Alle meine Entchen
    beats: 40,
    tune: 'C5 1 D5 1 E5 1 F5 1 G5 2 G5 2 A5 1 A5 1 A5 1 A5 1 G5 4 A5 1 A5 1 A5 1 A5 1 G5 4 F5 1 F5 1 F5 1 F5 1 E5 2 E5 2 D5 1 D5 1 D5 1 D5 1 C5 4',
    low: 'C4 0 C4 4 F4 8 C4 12 E6 14 F4 16 C4 20 E6 22 F4 24 C4 28 C4 30 G4 32 C4 36 C6 37 E6 38 G6 39',
  },
  { // Bruder Jakob
    beats: 32,
    tune: 'C5 1 D5 1 E5 1 C5 1 C5 1 D5 1 E5 1 C5 1 E5 1 F5 1 G5 2 E5 1 F5 1 G5 2 G5 .5 A5 .5 G5 .5 F5 .5 E5 1 C5 1 G5 .5 A5 .5 G5 .5 F5 .5 E5 1 C5 1 C5 1 G4 1 C5 2 C5 1 G4 1 C5 2',
    low: 'C4 0 C4 4 C4 8 E6 11 C4 12 E6 15 C4 16 C4 20 C4 24 C4 26 C4 28 C4 30 C6 30.5 E6 31 G6 31.5',
  },
  { // Morgen kommt der Weihnachtsmann
    beats: 48,
    tune: 'C5 1 C5 1 G5 1 G5 1 A5 1 A5 1 G5 2 F5 1 F5 1 E5 1 E5 1 D5 1 D5 1 C5 2 G5 1 G5 1 F5 1 F5 1 E5 1 E5 1 D5 2 G5 1 G5 1 F5 1 F5 1 E5 1 E5 1 D5 2 C5 1 C5 1 G5 1 G5 1 A5 1 A5 1 G5 2 F5 1 F5 1 E5 1 E5 1 D5 1 D5 1 C5 2',
    low: 'C4 0 F4 4 C4 6 F4 8 C4 10 G4 12 C4 14 C4 16 F4 18 C4 20 G4 22 C4 24 F4 26 C4 28 G4 30 C4 32 F4 36 C4 38 F4 40 C4 42 G4 44 C4 46 C6 46.5 E6 47 G6 47.5',
  },
];
export const TUNES = SONGS.length;
export interface Pin { tine: number; song: number; angle: number }
/** After the last note there is a bare strip on the drum: here the song begins and ends. */
export const BARE = 0.09;
const START = 0.12;
export const PINS: Pin[] = SONGS.flatMap(({ beats, tune, low }, song) => {
  const words = (text: string): [Note, number][] => {
    const w = text.split(' ');
    return Array.from({ length: w.length / 2 }, (_, i): [Note, number] => [w[2 * i] as Note, Number(w[2 * i + 1])]);
  };
  let beat = 0;
  const notes = words(tune).map(([note, long]): [Note, number] => {
    beat += long;
    return [note, beat - long];
  });
  const turn: Record<string, number> = {};
  return [...notes, ...words(low)].sort((a, b) => a[1] - b[1]).map(([note, at]): Pin => {
    // Tongues with the same tone take turns.
    const same = COMB.flatMap((n, i) => (n === note ? [i] : []));
    turn[note] = (turn[note] ?? -1) + 1;
    return { tine: same[turn[note] % same.length], song, angle: START + (at / beats) * (1 - BARE) * 2 * Math.PI };
  });
});
export const lengthOfTune = (song: number): number => SONGS[song].beats;

// --- wheels ----------------------------------------------------------------------------------------------------------------
/** The spring turns the barrel, its teeth turn the drum. */
export const BARREL = { teeth: 36, r: 18 };
export const PINION = { teeth: 24, r: 12 };
export const GEAR = { teeth: 54, r: 13.5 };
export const SMALL = { teeth: 9, r: 2.25 };
/** Worm wheel: one turn of the worm moves it by one tooth. */
export const WHEEL = { teeth: 32, r: 8 };
export const barrelOf = (phase: number): number => (phase * PINION.teeth) / BARREL.teeth;
export const shaftOf = (phase: number): number => (phase * GEAR.teeth) / SMALL.teeth;
export const fanOf = (phase: number): number => shaftOf(phase) * WHEEL.teeth;

// --- the spring --------------------------------------------------------------------------------------------------------------
/** How many turns the key can be wound, and how many are in it at the beginning. */
export const FULL = 2.2;
export const AT_FIRST = 1;
const [CORE, WALL] = [3, 16.2];
/** Turns of steel band when it is run down. The band keeps its length, so its coils move from the wall to the core. */
const COILS = 5;
export const BAND = 2 * Math.PI * COILS * 12.4;
const shapeFor = (turns: number): number => {
  const lengthFor = (k: number): number => {
    let sum = 0;
    for (let i = 0; i < 200; i++) {
      const [a, b] = [i / 200, (i + 1) / 200].map((u) => CORE + (WALL - CORE) * u ** k);
      sum += Math.hypot(b - a, ((a + b) / 2) * ((2 * Math.PI * turns) / 200));
    }
    return sum;
  };
  let [low, high] = [0.05, 12];
  for (let i = 0; i < 30; i++) {
    const k = (low + high) / 2;
    if (lengthFor(k) > BAND) low = k;
    else high = k;
  }
  return low;
};
/** Worked out once, because the spring is drawn anew in every picture. */
const SHAPES = Array.from({ length: 81 }, (_, i) => shapeFor(COILS - 0.4 + (i / 80) * 3));
export function coil(wound: number, n = 240): { r: number; turn: number }[] {
  const turns = COILS + wound;
  const at = clamp((wound + 0.4) / 3) * 80;
  const k = Math.min(79, Math.floor(at));
  const bow = mix(SHAPES[k], SHAPES[k + 1], at - k);
  return Array.from({ length: n + 1 }, (_, i) => ({ r: CORE + (WALL - CORE) * (i / n) ** bow, turn: -turns * (i / n) }));
}

// --- running ----------------------------------------------------------------------------------------------------------------------
/** One turn of the drum at full force. */
export const ROUND = 17;
const FAST = (2 * Math.PI) / ROUND;
const FRICTION = 0.06;
const OIL = 0.12;
export interface Tine {
  /** Counts how often it was let go. */
  count: number;
  /** Seconds since then. */
  since: number;
  lift: number;
  /** What is left of the tone: a pin that touches the tongue stops it. */
  level: number;
}
export interface Box {
  phase: number;
  /** Turning speed, 1 is the normal one. */
  speed: number;
  /** Turns of the key so far. */
  key: number;
  /** Which song lies under the comb, and where the drum really is: 0, 1, 2. */
  song: number;
  shift: number;
  /** 1: the air brake is taken off. */
  loose: number;
  tines: Tine[];
}
export const START_PHASE = 0.02;
export const fresh = (): Box => ({
  phase: START_PHASE, speed: 0, key: 0, song: 0, shift: 0, loose: 0,
  tines: COMB.map(() => ({ count: 0, since: 99, lift: 0, level: 0 })),
});
export const wound = (b: { key: number; phase: number }): number => AT_FIRST + b.key - barrelOf(b.phase - START_PHASE) / (2 * Math.PI);
/** The force of the spring is nearly even, only the very last bit is weak. */
export const force = (turns: number): number => smooth(-0.02, 0.2, turns) * (0.85 + (0.15 * turns) / FULL);

const round = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
/** How high a pin holds a tongue, seen from the place where it touches it. */
export const lifted = (rel: number): number => (rel >= 0 && rel < LET_GO ? REACH * Math.sin(rel) : 0);
const BY_TINE = SONGS.map((_, song) => COMB.map((_, tine) => PINS.filter((p) => p.song === song && p.tine === tine).map((p) => p.angle)));

export function wind(b: Box, to: number): Box {
  // The ratchet lets the key turn one way only, and a full spring stops it.
  const room = FULL - wound(b);
  return { ...b, key: b.key + clamp(to - b.key, 0, Math.max(0, room)) };
}
export function pluck(b: Box, tine: number): Box {
  return { ...b, tines: b.tines.map((t, i) => (i === tine && t.lift === 0 ? { ...t, count: t.count + 1, since: 0, level: 1 } : t)) };
}
export const TICK = 1 / 120;
export function step(b: Box, dt: number, on: boolean, song: number, bare: boolean): Box {
  const n = Math.max(1, Math.round(dt / TICK));
  for (let i = 0; i < n; i++) b = tick(b, dt / n, on, song, bare);
  return b;
}
const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));
function tick(b: Box, dt: number, on: boolean, song: number, bare: boolean): Box {
  const loose = follow(b.loose, bare ? 1 : 0, dt / 0.5);
  const shift = follow(b.shift, song, dt / 0.35);
  let { speed } = b;
  if (on) {
    // Most of the mass that has to get going is in the wing.
    const push = force(wound(b));
    const air = (1 - FRICTION - OIL) * (1 - loose) * speed * speed;
    speed += ((push - FRICTION - OIL * speed - air) / mix(0.16, 0.05, loose)) * dt;
    if (speed < 0) speed = 0;
  } else speed = follow(speed, 0, dt * Math.max(6, speed * 8));
  const phase = b.phase + speed * FAST * dt;
  const settled = Math.abs(shift - Math.round(shift)) < 0.12 ? Math.round(shift) : -1;
  const tines = b.tines.map((t, i): Tine => {
    let { count, since, level } = t;
    since += dt;
    let lift = 0;
    if (settled >= 0) for (const angle of BY_TINE[settled][i]) {
      const rel = round(phase - angle);
      lift = Math.max(lift, lifted(rel));
      if (phase > b.phase && rel >= LET_GO && rel - (phase - b.phase) < LET_GO) [count, since, level] = [count + 1, 0, 1];
    }
    if (lift > 0) level = 0;
    return { count, since, level, lift };
  });
  return { ...b, phase, speed, shift, song, loose, tines };
}
/** Seconds until a tongue is still again, the low ones ring longer. */
export const ring = (i: number): number => 0.9 * Math.sqrt(523 / hertz(COMB[i]));
/** Where the tip of a tongue is. The trembling is drawn slowly enough to be seen. */
export function tip(t: Tine, i: number): number {
  if (t.lift > 0) return t.lift;
  const left = Math.exp(-t.since / ring(i));
  return left < 0.02 || t.level === 0 ? 0 : LIFT * left * Math.cos(2 * Math.PI * 13 * t.since);
}
export const calm = (b: Box, on: boolean, song: number, bare: boolean): boolean =>
  b.speed < 1e-4 && (!on || force(wound(b)) <= FRICTION) && b.shift === song && b.loose === (bare ? 1 : 0)
  && b.tines.every((t, i) => t.lift > 0 || t.level === 0 || t.since > 4 * ring(i));

/** For the ride: a note in the first song that comes late enough. */
export const RIDER = PINS.find((p) => p.song === 0 && p.angle > 2.2 && COMB[p.tine] === 'G5')!;
export const spot = (rel: number, r = REACH): P2 => [r * Math.sin(rel), -r * Math.cos(rel)];
export const drift = (a: number, b: number, s: number): number => mix(a, b, smooth(0, 1, s));
