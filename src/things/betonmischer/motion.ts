import { clamp } from '../../engine/opening';

// Metres and seconds. `a` runs along the axis of the drum, from the closed end at the cab (0) up to the opening at the back.
/** Inside of the drum: [a, radius]. */
export const DRUM: readonly (readonly [number, number])[] = [
  [0, 0.72],
  [0.12, 0.84],
  [1.25, 1.12],
  [2.55, 1.12],
  [5.3, 0.5],
];
export const LONG = 5.3;
export const LIP = 0.5;
/** The axis rises to the back. */
export const TILT = (11.7 * Math.PI) / 180;
/** From one turn of a spiral to the next. There are two of them, one opposite the other. */
export const PITCH = 1.8;
export const FASTEST = 12;
/** What fits into the mould next to the lorry, cubic metres. */
export const LOAD = 4.2;

export function radius(a: number): number {
  const x = clamp(a, 0, LONG);
  const i = DRUM.findIndex(([at], k) => k > 0 && x <= at);
  const [[a0, r0], [a1, r1]] = [DRUM[i - 1], DRUM[i]];
  return r0 + ((r1 - r0) * (x - a0)) / (a1 - a0);
}

/** Part of a circle that lies below the height y, seen from its middle. */
export function segment(r: number, y: number): number {
  const h = clamp(y, -r, r);
  return r * r * Math.acos(-h / r) + h * Math.sqrt(Math.max(0, r * r - h * h));
}
const SLICES = 44;
/** Cubic metres below a flat surface that is `h` above the axis at the closed end and falls by `slope` for each metre. */
export function volume(h: number, slope: number): number {
  const d = LONG / SLICES;
  let sum = 0;
  for (let i = 0; i < SLICES; i++) sum += segment(radius((i + 0.5) * d), h - slope * (i + 0.5) * d) * d;
  return sum;
}
export function level(amount: number, slope: number): number {
  let [lo, hi] = [-4, 4];
  for (let i = 0; i < 26; i++) {
    const m = (lo + hi) / 2;
    if (volume(m, slope) < amount) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** Where a spiral touches the wall at the lowest line of the drum: it wanders to the cab while the drum mixes. */
export const wander = (angle: number): number => (-angle * PITCH) / (2 * Math.PI);

/** The slide: left mixes and pulls in, right pushes out, the middle stands still. Turns a minute, in is positive. */
export function wish(slide: number): number {
  const x = (0.5 - slide) * 2;
  return Math.abs(x) < 0.12 ? 0 : (FASTEST * (Math.abs(x) - 0.12) * Math.sign(x)) / 0.88;
}

/** A portion on its way: how far it has come, 0 to 1, and how many cubic metres it holds. */
export interface Portion {
  s: number;
  v: number;
}
export interface Mixer {
  angle: number;
  /** Turns a minute, mixing is positive. */
  rpm: number;
  /** Cubic metres: in the drum, still to come from above, in the mould. */
  amount: number;
  coming: number;
  mould: number;
  /** Portions that fall in from above, and that slide down the chute. */
  rain: Portion[];
  chute: Portion[];
  /** The mould is being changed for an empty one. */
  leaving: boolean;
  /** How much the surface falls towards the opening for each metre along the axis. */
  slope: number;
  /** Cubic metres a second that run out. */
  out: number;
  /** 0 is fresh, 1 is as hard as stone, and how far the lump has turned with the drum since then. */
  set: number;
  stuck: number;
}
export const FLAT = Math.tan(TILT);
export const START = 3;
export const parked = (): Mixer => ({ angle: 0, rpm: 0, amount: START, coming: 0, mould: 0, rain: [], chute: [], leaving: false, slope: FLAT, out: 0, set: 0, stuck: 0 });

/** From 5 turns a minute on, the concrete stays between the spirals and is pushed along, up to the opening if need be. */
export const pushed = (rpm: number): number => FLAT + (rpm > 0 ? 0.08 : 0.5) * clamp(rpm / 5, -1, 1);
/** The surface at the opening, above the axis. */
export const mouth = (amount: number, slope: number): number => level(amount, slope) - slope * LONG;
/** A screw moves its load by one pitch for each turn. So much then comes over the lip, cubic metres a second. */
export const flow = (amount: number, slope: number, rpm: number): number => (rpm < 0 ? (-rpm / 60) * PITCH * segment(LIP, Math.min(0, mouth(amount, slope))) : 0);

/** Seconds from the top into the drum, and from the lip into the mould. */
export const FALL = 2;
export const SLIDE = 2.4;
const FILLING = 0.4;
const SETTING = 7;

const follow = (now: number, to: number, by: number): number => now + clamp(to - now, -by, by);
const sum = (portions: Portion[]): number => portions.reduce((n, p) => n + p.v, 0);
/** Portions move on, a new one starts, and what has arrived is counted. */
function convey(portions: Portion[], start: number, by: number, seats: number): [Portion[], number] {
  let done = 0;
  const next: Portion[] = [];
  for (const { s, v } of portions)
    if (s + by >= 1) done += v;
    else next.push({ s: s + by, v });
  const last = next.at(-1);
  if (start > 0) {
    if (last && last.s < 1 / seats) last.v += start;
    else next.push({ s: 0, v: start });
  }
  return [next, done];
}

/** One moment further. `forgotten`: nobody turns the drum, and the concrete sets. */
export function step(s: Mixer, dt: number, slide: number, forgotten: boolean): Mixer {
  let { amount, coming, mould, set, leaving } = s;
  const hard = set >= 1;
  const rpm = follow(s.rpm, forgotten && !hard ? 0 : wish(slide), 7 * dt);
  const turn = ((rpm * 2 * Math.PI) / 60) * dt;
  if (forgotten) {
    if (rpm === 0 || hard) set = Math.min(1, set + dt / SETTING);
  } else if (set > 0) set = Math.max(0, set - dt / 0.8);
  const slope = hard ? s.slope : s.slope + (pushed(rpm) - s.slope) * (1 - Math.exp(-dt / 1.3));
  const drop = Math.min(coming, FILLING * dt);
  coming -= drop;
  const [rain, fallen] = convey(s.rain, drop, dt / FALL, 16);
  let out = 0;
  let over = 0;
  // A hard lump lets nothing more in: it runs down the chute at once.
  if (hard) over = fallen;
  else {
    amount += fallen;
    if (set === 0) out = Math.min(amount / Math.max(dt, 1e-3), flow(amount, slope, rpm));
    // What sticks to the wall in the end is carried out as well.
    if (set === 0 && rpm < -1 && amount < 0.25) out = Math.min(amount / Math.max(dt, 1e-3), Math.max(out, 0.03));
    amount = Math.max(0, amount - out * dt);
    over = out * dt;
  }
  const [chute, landed] = convey(s.chute, over, dt / SLIDE, 36);
  if (leaving) {
    mould = Math.max(0, mould - 5 * dt);
    leaving = mould > 0;
  }
  mould = Math.min(LOAD, mould + landed);
  return { angle: s.angle + turn, rpm, amount, coming, mould, rain, chute, leaving, slope, out, set, stuck: hard ? s.stuck + turn : set > 0 ? s.stuck : 0 };
}

/** One more load: the mould is changed for an empty one, and the drum is filled up again. */
export const refill = (s: Mixer): Mixer => ({ ...s, leaving: s.mould > 0, coming: Math.max(0, LOAD - s.amount - sum(s.rain) - sum(s.chute)) });
/** All the concrete there is. */
export const total = (s: Mixer): number => s.amount + s.coming + s.mould + sum(s.rain) + sum(s.chute);

export const calm = (s: Mixer, forgotten: boolean): boolean =>
  s.rpm === 0 && s.coming <= 0 && !s.leaving && !s.rain.length && !s.chute.length && (s.set >= 1 || Math.abs(s.slope - FLAT) < 0.001) && s.set === (forgotten ? 1 : 0);
