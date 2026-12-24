import { clamp, smooth } from '../../engine/opening';

/** Small excursion submarine in a cut-out piece of the sea. Metres, seconds, cubic metres. x is forward, y up from the axis of the hull. */

export const G = 9.81;
/** Tonnes per cubic metre of sea water. */
export const SALT = 1.025;
/** Height of the surface above the sea bed. */
export const SEA = 6.5;
export const HULL = { r: 1.1, back: -2.65, front: 2.75 };
/** The two ballast tanks lie outside the dry hull, in the nose and in the tail. */
export const NOSE = { from: 2.8, to: 4.95 };
export const TAIL = { from: -2.7, to: -4.45, end: -5.2 };
export const TOWER = { x: 0.75, long: 0.62, wide: 0.42, low: 1.0, top: 2.15, room: 0.9 };
export const MAST = 2.75;
const WALL = 0.05;

/** Outer radius of the boat at x. */
export function radius(x: number): number {
  if (x > HULL.front) return HULL.r * Math.sqrt(Math.max(0, 1 - ((x - HULL.front) / (NOSE.to - HULL.front)) ** 2));
  if (x < HULL.back) return HULL.r * Math.max(0, 1 - Math.min(1, (HULL.back - x) / (HULL.back - TAIL.end)) ** 1.9 * 0.9);
  return HULL.r;
}
export const inside = (x: number): number => Math.max(0, radius(x) - WALL);

/** Part of a circle below the height h over its middle. */
export function segment(r: number, h: number): number {
  if (h <= -r) return 0;
  if (h >= r) return Math.PI * r * r;
  return r * r * (Math.PI / 2 + Math.asin(h / r)) + h * Math.sqrt(r * r - h * h);
}
export interface Tank { from: number; to: number }
const SLICES = 60;
/** Room in a tank below the height h. */
export function room({ from, to }: Tank, h: number): number {
  let sum = 0;
  const d = (to - from) / SLICES;
  for (let i = 0; i < SLICES; i++) sum += segment(inside(from + (i + 0.5) * d), h) * Math.abs(d);
  return sum;
}
export const TANKS: Tank[] = [NOSE, TAIL];
export const ROOMS = TANKS.map((t) => room(t, 9));
export const ROOM = ROOMS[0] + ROOMS[1];

/** Heights for filled shares of 0, 1/64 ... 1. Looked up, because the picture asks for it all the time. */
const LEVELS = TANKS.map((t, k) => Array.from({ length: 65 }, (_, i) => {
  let [lo, hi] = [-HULL.r, HULL.r];
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    if (room(t, mid) < (ROOMS[k] * i) / 64) lo = mid;
    else hi = mid;
  }
  return i === 0 ? -HULL.r : i === 64 ? HULL.r : (lo + hi) / 2;
}));
/** Height of the water in a tank that is filled to this share. */
export function level(tank: number, share: number): number {
  const f = clamp(share) * 64;
  const i = Math.min(63, Math.floor(f));
  return LEVELS[tank][i] + (LEVELS[tank][i + 1] - LEVELS[tank][i]) * (f - i);
}

/** Room below the surface, looked up in steps of a centimetre: hull and tower, and the tanks. */
const table = (f: (h: number) => number): ((h: number) => number) => {
  const all = Array.from({ length: 341 }, (_, i) => f(-1.2 + i * 0.01));
  return (h) => {
    const i = clamp((h + 1.2) / 3.4) * 340;
    const n = Math.min(339, Math.floor(i));
    return all[n] + (all[n + 1] - all[n]) * (i - n);
  };
};
/** Dry hull and tower under water, when the surface is h above the axis. */
export const dry = table((h) => segment(HULL.r, h) * (HULL.front - HULL.back) + TOWER.room * clamp((h - TOWER.low) / (TOWER.top - TOWER.low)));
export const wet = table((h) => room(NOSE, h) + room(TAIL, h));

/** With full tanks the boat is this much too heavy, in cubic metres of water. */
export const HEAVY = 0.25;
/** What the boat weighs without the water in its tanks, as cubic metres of sea water. */
export const WEIGHT = dry(9) + HEAVY;
/** Water that has to move along when the boat rises, and the brake of the water. */
const ALONG = 26;
const BRAKE = 11.5;
/** The axis when the boat stands on the ground. */
export const GROUND = 1.62;

export const pressure = (y: number): number => 1 + (SALT * G * Math.max(0, SEA - y)) / 100;
/** Air is counted as the room it needs at the surface. */
export const FULL_BLOW = ROOM * pressure(GROUND);
/** Three bottles of 60 litres at 200 bar. */
export const BOTTLES = 0.18 * 200;
/** The crew only lets water in when there is enough air to come up again. */
export const RESERVE = FULL_BLOW * 1.12;
const BLOW = 2.4;
const FLOOD = 1.7;
const PUMP = BOTTLES / 9;

/** Pull of the water upwards minus weight, in tonnes. */
export const lift = (y: number, water: number): number => SALT * (dry(SEA - y) + wet(SEA - y) - water - WEIGHT);
/** Where the boat floats with empty tanks. */
export const AFLOAT = ((): number => {
  let [lo, hi] = [GROUND, SEA + 2];
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (lift(mid, 0) > 0) lo = mid;
    else hi = mid;
  }
  return lo;
})();

export interface Boat {
  /** Height of the axis over the sea bed, and its speed. */
  y: number;
  vy: number;
  /** Air in both tanks together. */
  air: number;
  bottles: number;
  /** 0 closed, 1 open. */
  vent: number;
  valve: number;
  speed: number;
  way: number;
  screw: number;
  /** Air that has left into the water in the last moment: at the top and at the bottom of the tanks. */
  top: number;
  below: number;
  /** Water that ran into the tanks in the last moment, negative: out. */
  into: number;
  rest: number;
}
export const water = (b: Boat): number => ROOM - Math.min(ROOM, b.air / pressure(b.y));
export const share = (b: Boat): number => water(b) / ROOM;
export const afloat = (): Boat => ({ y: AFLOAT, vy: 0, air: ROOM * pressure(AFLOAT), bottles: BOTTLES, vent: 0, valve: 0, speed: 0, way: 0, screw: 0, top: 0, below: 0, into: 0, rest: 0 });
export const breathes = (y: number): boolean => y + MAST > SEA + 0.25;

export const TICK = 1 / 60;
const FAST = 1.3;
const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));

/** One tick. `lever`: 1 blows air into the tanks, -1 opens the flaps on top. `stuck`: the flaps cannot be shut. */
function tick(b: Boat, lever: number, thrust: number, stuck: boolean): Boat {
  const p = pressure(b.y);
  const before = water(b);
  const wantsDown = lever < -0.1 && (b.bottles >= RESERVE || b.vent > 0.5);
  const vent = follow(b.vent, stuck ? 1 : wantsDown ? Math.min(1, -lever * 1.2) : 0, TICK * 3);
  // Blowing stops when the last water is out. With a flap that is stuck, the crew keeps the reserve.
  const wantsUp = lever > 0.1 && b.bottles > (stuck ? RESERVE : 0) && (before > 0.02 || stuck);
  const valve = follow(b.valve, wantsUp ? Math.min(1, lever * 1.2) : 0, TICK * 3);
  const blown = Math.min(b.bottles, BLOW * valve * TICK);
  let air = b.air + blown;
  // On top the air can only leave while water pushes in from below: not above the level outside.
  const least = Math.max(0, ROOM - wet(SEA - b.y));
  const top = Math.max(0, Math.min(air - least * p, FLOOD * p * vent * TICK + (vent > 0.3 ? blown : 0)));
  air -= top;
  const below = Math.max(0, air - ROOM * p);
  air -= below;
  let bottles = b.bottles - blown;
  if (breathes(b.y) && valve === 0) bottles = Math.min(BOTTLES, bottles + PUMP * TICK);

  const inTanks = ROOM - Math.min(ROOM, air / p);
  const mass = SALT * (WEIGHT + inTanks + ALONG);
  // Near the surface the boat makes waves, and they take its swing away.
  const waves = 45 * smooth(1.6, 0.4, SEA - b.y);
  const force = lift(b.y, inTanks) * G - SALT * BRAKE * b.vy * Math.abs(b.vy) - waves * b.vy;
  let vy = b.vy + (force / mass) * TICK;
  let y = b.y + vy * TICK;
  if (y <= GROUND) [y, vy] = [GROUND, Math.max(0, vy)];
  if (Math.abs(vy) < 0.003 && Math.abs(force) < 0.06) vy = 0;
  const sits = y < GROUND + 0.03;
  const goal = sits ? 0 : thrust * FAST;
  const speed = follow(b.speed, goal, TICK * (sits ? 1.5 : 0.5));
  return { y, vy, air, bottles, vent, valve, speed, way: b.way + speed * TICK, screw: b.screw + thrust * 9 * TICK, top, below, into: inTanks - before, rest: 0 };
}

export function step(b: Boat, dt: number, lever: number, thrust: number, stuck: boolean): Boat {
  let rest = b.rest + dt;
  let next = b;
  let [top, below, into] = [0, 0, 0];
  while (rest >= TICK - 1e-9) {
    next = tick(next, lever, thrust, stuck);
    top += next.top;
    below += next.below;
    into += next.into;
    rest -= TICK;
  }
  return { ...next, top, below, into, rest: Math.max(0, rest) };
}
export const calm = (b: Boat, lever: number, thrust: number, stuck: boolean): boolean =>
  b.vy === 0 && b.speed === 0 && thrust === 0 && Math.abs(lever) <= 0.1 && b.valve === 0 && b.vent === (stuck ? 1 : 0) &&
  Math.abs(b.into) < 1e-7 && b.top < 1e-7 && (b.bottles >= BOTTLES || !breathes(b.y));

/** Openings of the tanks: holes at the bottom that never close, flaps on top. */
export const HOLES = [{ from: 3.05, to: 3.55 }, { from: -3.45, to: -2.95 }];
export const FLAPS = [{ from: 3.1, to: 3.42 }, { from: -3.42, to: -3.1 }];
