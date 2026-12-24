import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A two stage rocket for kerosene and liquid oxygen. Metres, kilograms, seconds, newtons.
 * The big engine has the published values of the F-1. The rocket around it is made up, but adds up.
 */
export const G = 9.80665;
const AIR = 101325;

export const FIRST = { sea: 6_770_000, vacuum: 7_770_000, isp: 263, throat: 0.4433, exit: 1.7732, dry: 24_000, fuel: 370_000 };
export const SECOND = { vacuum: 1_200_000, isp: 345, dry: 6_000, fuel: 90_000 };
export const LOAD = { satellite: 8_000, fairing: 2_000, lead: 230_000 };
/** Oxygen to kerosene by weight, and what a cubic metre of each weighs. */
export const MIX = 2.27;
export const DENSE = { oxygen: 1141, kerosene: 810, lead: 11_340 };

/** Kilograms a second with the engine wide open. */
export const FLOW = [FIRST.sea / (FIRST.isp * G), SECOND.vacuum / (SECOND.isp * G)] as const;

export const pressure = (h: number): number => Math.exp(-Math.max(0, h) / 7500);

/** Push of the engine. In thick air the air pushes back on the opening of the nozzle. */
export function thrust(stage: 1 | 2, throttle: number, h: number): number {
  if (stage === 2) return SECOND.vacuum * throttle;
  return Math.max(0, FIRST.vacuum * throttle - Math.PI * FIRST.exit ** 2 * AIR * pressure(h));
}

// --- tanks ------------------------------------------------------------------

export const INSIDE = 3.48;
export const DOME = 0.9;
/** Radius of a tank from y = 0 to y = high: a barrel with a flat dome at each end. */
export function wide(y: number, high: number): number {
  const d = y < DOME ? DOME - y : y > high - DOME ? y - high + DOME : 0;
  return INSIDE * Math.sqrt(Math.max(0, 1 - (d / DOME) ** 2));
}
/** Cubic metres below the level. */
export function volume(level: number, high: number): number {
  const area = Math.PI * INSIDE ** 2;
  // Integral of 1 - u^2 inside a dome.
  const dome = (u: number): number => area * DOME * (u - u ** 3 / 3);
  const l = clamp(level, 0, high);
  const low = dome(1) - dome(1 - Math.min(l, DOME) / DOME);
  const barrel = area * clamp(l - DOME, 0, high - 2 * DOME);
  const top = dome(Math.max(0, l - high + DOME) / DOME);
  return low + barrel + top;
}
export function levelOf(cubic: number, high: number): number {
  let [lo, hi] = [0, high];
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (volume(m, high) < cubic) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** Cubic metres of oxygen and kerosene in so many kilograms of both. */
export const cubic = (fuel: number): { oxygen: number; kerosene: number } => ({
  oxygen: (fuel * MIX) / (1 + MIX) / DENSE.oxygen,
  kerosene: fuel / (1 + MIX) / DENSE.kerosene,
});
/** Height of a tank that holds this much, with a little air on top. */
export const tall = (cubicMetres: number): number => (cubicMetres * 1.03) / (Math.PI * INSIDE ** 2) + (2 / 3) * DOME;

// --- flight --------------------------------------------------------------------

export interface Flight {
  h: number;
  v: number;
  throttle: number;
  /** What is left in the first and second stage. */
  fuel: [number, number];
  stage: 1 | 2;
  /** Distance to the dropped stage, how fast it grows, and seconds on the clock of the viewer since. */
  gap: number;
  away: number;
  since: number;
  /** Seconds since the nose opened, -1 while it is closed. */
  open: number;
  /** Seconds since the satellite was let go, -1 before. */
  free: number;
  /** Lead instead of a satellite. */
  heavy: boolean;
}

export const parked = (heavy = false): Flight => ({ h: 0, v: 0, throttle: 0, fuel: [FIRST.fuel, SECOND.fuel], stage: 1, gap: 0, away: 0, since: -1, open: -1, free: -1, heavy });

export const SPACE = 100_000;
const NOSE_OFF = 110_000;
/** So long the engine of the second stage waits after the split, seconds. */
const WAIT = 1.4;

export function mass(s: Flight): number {
  const top = SECOND.dry + s.fuel[1] + (s.heavy ? LOAD.lead : LOAD.satellite) + (s.open < 0 ? LOAD.fairing : 0);
  return top + (s.stage === 1 ? FIRST.dry + s.fuel[0] : 0);
}
export const burning = (s: Flight): boolean => s.throttle > 0.02 && s.fuel[s.stage - 1] > 0 && (s.stage === 1 || s.since > WAIT) && s.free < 0;
export const push = (s: Flight): number => (burning(s) ? thrust(s.stage, s.throttle, s.h) : 0);

/** How many seconds pass in one second of watching. Take-off and the split run in real time. */
export function lapse(s: Flight): number {
  if (s.h <= 0) return s.heavy && s.throttle > 0.9 ? 4 : 1;
  const far = mix(mix(1, 12, smooth(60, 4000, s.h)), 24, smooth(1.2 * SPACE, 2 * SPACE, s.h));
  return s.since >= 0 ? mix(1, far, smooth(4, 9, s.since)) : far;
}

/** One moment further. `slide` is the wanted throttle, `split` drops the first stage. */
export function step(now: Flight, dt: number, slide: number, split = false): Flight {
  let s: Flight = { ...now, fuel: [...now.fuel] };
  // Mission done: pulling the slide back brings the next rocket.
  if (s.free >= 0) return slide < 0.05 ? parked(s.heavy) : { ...s, free: Math.min(4, s.free + dt), throttle: 0 };
  s.throttle += (slide - s.throttle) * (1 - Math.exp(-dt / 0.25));
  if (Math.abs(slide - s.throttle) < 0.002) s.throttle = slide;
  if (split && canSplit(s)) {
    s.stage = 2;
    s.since = 0;
    s.away = 1.6;
  }
  if (s.since >= 0) s.since = Math.min(99, s.since + dt);
  if (s.open >= 0) s.open = Math.min(9, s.open + dt);

  const time = dt * lapse(s);
  const parts = Math.ceil(time / 0.1);
  for (let i = 0; i < parts; i++) {
    const t = time / parts;
    const k = s.stage - 1;
    const force = push(s);
    const m = mass(s);
    if (force > 0) s.fuel[k] = Math.max(0, s.fuel[k] - FLOW[k] * s.throttle * t);
    const g = G * (6_371_000 / (6_371_000 + s.h)) ** 2;
    const drag = 0.5 * 1.225 * pressure(s.h) * 0.3 * Math.PI * 3.6 ** 2 * s.v * Math.abs(s.v);
    const a = (force - drag) / m - g;
    if (s.since >= 0 && s.gap < 400) {
      s.away += (force / m) * t;
      s.gap += s.away * t;
    }
    // On its feet the table carries what the engine does not.
    if (s.h <= 0 && a <= 0) {
      s.v = 0;
      break;
    }
    s.v += a * t;
    // It comes down as gently as with a parachute.
    s.v = Math.max(s.v, -Math.max(2, s.h * 0.4));
    s.h += s.v * t;
    if (s.h <= 0) {
      if (s.stage === 2) return { ...parked(s.heavy), throttle: s.throttle };
      s.h = 0;
      s.v = 0;
      break;
    }
  }
  if (s.stage === 2 && s.open < 0 && s.h > NOSE_OFF && s.since > 3.5) s.open = 0;
  if (s.stage === 2 && s.fuel[1] <= 0 && s.h > SPACE && s.open > 2) s.free = 0;
  // Filled up again while it stands still. Waiting, so it goes fast.
  if (s.h <= 0 && s.stage === 1 && slide < 0.05 && s.throttle < 0.05) s.fuel[0] = Math.min(FIRST.fuel, s.fuel[0] + (FIRST.fuel / 3) * dt);
  return s;
}

/** The stage only comes off when there is room below. */
export const canSplit = (s: Flight): boolean => s.stage === 1 && s.h > 60;

/** Height on the scale, 0 to 1: every mark is ten times higher than the last. */
export const scale = (h: number): number => clamp(Math.log10(1 + Math.max(0, h) / 10) / 5);
