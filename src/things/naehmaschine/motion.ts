import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * Sewing machine, seen from its head. The cloth moves towards +x (left on the screen), all shafts lie along z.
 * One turn of the main shaft is one stitch. Angles in degrees, 0 is the needle at the top.
 */
const RAD = Math.PI / 180;
export const PLATE = 9;
export const CLOTH = 0.32;
/** Top of both layers, underside of the needle plate, and the place in the cloth where the two threads hold each other. */
export const TOP = PLATE + 2 * CLOTH;
export const UNDER = 8.6;
export const LOCK = PLATE + CLOTH;

// --- needle: crank and rod ------------------------------------------------------------------------------------------------------------------------
export const SHAFT: P2 = [0, 22.8];
export const CRANK = 2;
export const ROD = 4.8;
/** From the pin of the needle bar down to the eye, and from the eye to the point. */
export const REACH = 8.7;
export const POINT = 0.45;
export const pin = (deg: number): number => SHAFT[1] + CRANK * Math.cos(deg * RAD) - Math.sqrt(ROD ** 2 - (CRANK * Math.sin(deg * RAD)) ** 2);
export const eye = (deg: number): number => pin(deg) - REACH;
/** Mean of the two dead points: at 180 degrees the needle stands lowest. */
export const LOWEST = eye(180);

// --- hook: two turns for one stitch ------------------------------------------------------------------------------------------------------------------
/** The hook comes when the needle has risen this much, only then the thread stands off as a loop. */
export const RISE = 0.27;
export const CATCH = ((): number => {
  let [low, high] = [180, 260];
  for (let i = 0; i < 40; i++) {
    const at = (low + high) / 2;
    if (eye(at) - LOWEST < RISE) low = at;
    else high = at;
  }
  return low;
})();
export const TIP = 2.1;
export const CASE = 1.45;
export const DEEP = 0.5; // half the depth of the bobbin case
export const HOOK: P2 = [0, LOWEST + RISE + 0.24 - TIP];
/** Angle of the tip, 0 at the top, growing towards +x. */
export const hook = (deg: number): number => (deg - CATCH) * 2;
/** Here the loop slips off the hook: it has passed the lowest point. */
export const SLIP = CATCH + 104;
/** Here the lever has pulled the loop up into the cloth. */
export const TIGHT = 402;

// --- cloth ----------------------------------------------------------------------------------------------------------------------------------------------
/** The cloth is pushed while the needle is out of it. */
export const FEED: P2 = [318, 430];
export const START = 92; // the point meets the cloth
export const fed = (deg: number): number => smooth(FEED[0], FEED[1], deg);
/** Teeth: how high they stand over the plate, and where they are on their way (0 to 1). */
export const teeth = (deg: number): { up: number; way: number } => {
  const d = (((deg - START) % 360) + 360) % 360 + START;
  return { up: mix(-0.42, 0.1, smooth(FEED[0] - 34, FEED[0] - 2, d) * (1 - smooth(FEED[1] + 0, FEED[1] + 20, d))), way: d < FEED[0] - 40 ? 1 - smooth(START, FEED[0] - 40, d) : fed(d) };
};

// --- upper thread -------------------------------------------------------------------------------------------------------------------------------------------
/** Where the loop is held: by the hook, then slipping up the other side, at last in the cloth. `x` is where the hole has got to. */
export function loop(deg: number, x: number): P3 {
  const carried = hook(Math.min(deg, SLIP)) * RAD;
  const at = (a: number, r: number): P3 => [HOOK[0] + r * Math.sin(a), HOOK[1] + r * Math.cos(a), 0.3];
  if (deg <= SLIP) return at(carried, TIP - 0.12);
  // It slips up the other side and closes. First it glides, then the lever pulls.
  const u = clamp((deg - SLIP) / (TIGHT - SLIP));
  const [turn, rest] = [clamp(u / 0.64), smooth(0.52, 1, u)];
  const [px, py, pz] = at(mix(carried, 340 * RAD, turn * (0.75 + 0.25 * turn)), mix(TIP - 0.12, CASE + 0.2, turn));
  return [mix(px, x, rest), mix(py, LOCK, rest), mix(pz, 0, turn)];
}
/** Where the bobbin case is (1), a thread has to pass in front of it or behind it. Outside (0) it goes straight. */
export const swerve = (x: number, y: number): number => smooth(CASE + 0.55, CASE - 0.05, Math.hypot(x - HOOK[0], y - HOOK[1]));
export const PAST = DEEP + 0.12;

/** From `a` to `b`, past the case on its near side (-1) or its far side (1). */
export function strand(a: P3, b: P3, side: -1 | 1, steps = 14): P3[] {
  return Array.from({ length: steps + 1 }, (_, i): P3 => {
    const t = i / steps;
    const [x, y] = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    return [x, y, mix(mix(a[2], b[2], t), side * PAST, swerve(x, y))];
  });
}
/**
 * The thread from the last finished hole (at `x + stitch`) to the eye of the needle, in this order.
 * `deg` runs from START (the point meets the cloth) to START + 360, `x` is how far the new hole has moved.
 */
export function under(deg: number, stitch: number): { points: P3[]; hold: P3; hole: number } {
  const x = stitch * fed(deg);
  const e = eye(deg);
  const last: P3 = [x + stitch, TOP + 0.05, 0];
  const needle: P3 = [0, e, 0];
  const hold: P3 = loop(deg, x);
  if (deg < CATCH) {
    if (e > TOP) return { points: [last, needle], hold: needle, hole: x };
    if (e > UNDER) return { points: [last, [0, TOP + 0.05, 0.1], needle], hold: needle, hole: x };
    // Going down the thread lies close to the needle. Coming up again it stands off as a loop.
    const off = 0.62 * smooth(180, CATCH, deg);
    const low: P3[] = [1, 2, 3, 4, 5, 6, 7].map((i) => i / 8).map((t): P3 => [0, mix(UNDER, e, t), 0.1 + off * Math.sin(Math.PI * t) ** 0.8]);
    return { points: [last, [0, TOP + 0.05, 0.1], [0, UNDER, 0.1], ...low, needle], hold: needle, hole: x };
  }
  const [top, bottom]: P3[] = [[x, TOP + 0.05, 0.06], [x, UNDER, 0.06]];
  const near = (p: P3): P3 => [p[0], p[1], -0.06];
  if (hold[1] > UNDER) return { points: [last, top, hold, near(top), needle], hold, hole: x };
  const back = strand(bottom, hold, 1);
  if (e < UNDER) return { points: [last, top, ...back, ...strand(hold, needle, -1).slice(1)], hold, hole: x };
  return { points: [last, top, ...back, ...strand(hold, near(bottom), -1).slice(1), ...(e < TOP ? [] : [near(top)]), needle], hold, hole: x };
}
export const long = (points: P3[]): number => points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - points[i][0], p[1] - points[i][1], p[2] - points[i][2]), 0);

// --- take-up lever: it gives and takes exactly the thread that needle and hook need -----------------------------------------------------------------------------
export const FRONT = -3.75; // the thread runs here, in front of the head
export const TENSION: P3 = [-2.6, 15.8, FRONT];
export const EDGE: P3 = [-0.5, 14.2, FRONT];
export const guide = (deg: number): P3 => [0, eye(deg) + 3.35, -0.42];
export const PIVOT: P2 = [2.9, 21.2];
export const ARM = 5.6;
/** Eye of the lever. `a` is its angle: 0 level, positive is up. */
export const lever = (a: number): P2 => [PIVOT[0] - ARM * Math.cos(a), PIVOT[1] + ARM * Math.sin(a)];
export const TILT: P2 = [-0.72, 0.58];
const above = (a: number): number => {
  const [x, y] = lever(a);
  return Math.hypot(x - TENSION[0], y - TENSION[1]) + Math.hypot(x - EDGE[0], y - EDGE[1]);
};
/** Stitch for which the cam is cut. */
export const STITCH = 0.85;
const needed = (deg: number): number => long([EDGE, guide(deg), [0, eye(deg), -0.1]]) + long(under(deg, STITCH).points);
/** New thread comes off the reel at the end, when the stitch is tight and the lever still goes on. */
export const used = (stitch: number): number => stitch + 2 * (TOP - LOCK);
const table: number[] = ((): number[] => {
  const raw = Array.from({ length: 361 }, (_, i) => needed(START + i) - used(STITCH) * smooth(TIGHT - 6, START + 352, START + i));
  // The lever stands highest when the least thread is needed.
  const store = above(TILT[1]) + Math.min(...raw);
  const angles = raw.map((n) => {
    let [low, high] = [-1.4, TILT[1] + 0.01];
    for (let k = 0; k < 30; k++) {
      const a = (low + high) / 2;
      if (above(a) < store - n) low = a;
      else high = a;
    }
    return low;
  });
  // A real cam has no corners.
  let soft = angles.slice(0, 360);
  for (let k = 0; k < 14; k++) soft = soft.map((_, i) => (soft[(i + 359) % 360] + 2 * soft[i] + soft[(i + 1) % 360]) / 4);
  return soft;
})();
export const tilt = (deg: number): number => {
  const i = (((deg - START) % 360) + 360) % 360;
  const k = Math.floor(i);
  return mix(table[k], table[(k + 1) % 360], i - k);
};
/** The cam: the roller sits on an arm of the lever and follows its edge. */
export const ROLLER = { arm: 1.8, r: 0.32, z: 2.6 };
const FACING = Math.atan2(SHAFT[1] - PIVOT[1], SHAFT[0] - PIVOT[0]);
export const roller = (deg: number): P2 => {
  // The arm points towards the shaft when the lever is low and turns away from it on the way up.
  const beta = mix(0.42, 1.36, (tilt(deg) - TILT[0]) / (TILT[1] - TILT[0]));
  return [PIVOT[0] + ROLLER.arm * Math.cos(FACING - beta), PIVOT[1] + ROLLER.arm * Math.sin(FACING - beta)];
};
/** Middle of the roller as seen from the cam, which turns with the shaft. */
export const camPath = (n = 180): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const deg = (i / n) * 360;
    const [x, y] = roller(deg);
    const a = turnOf(deg);
    const [dx, dy] = [x - SHAFT[0], y - SHAFT[1]];
    return [dx * Math.cos(-a) - dy * Math.sin(-a), dx * Math.sin(-a) + dy * Math.cos(-a)];
  });
/** Rotation of everything on the main shaft, about z: its top moves towards the person who sews (-x), as on a real machine. */
export const turnOf = (deg: number): number => deg * RAD;
/** Crank pin. */
export const knuckle = (deg: number): P2 => [SHAFT[0] - CRANK * Math.sin(deg * RAD), SHAFT[1] + CRANK * Math.cos(deg * RAD)];

// --- drive of the hook: a pair of gears, that is why it turns the other way and twice as fast -----------------------------------------------------------------
export const GEARS = { big: 40, small: 20 };
export const LOWER: P2 = [-3.6, 3.7];
const APART = Math.hypot(HOOK[0] - LOWER[0], HOOK[1] - LOWER[1]);
export const RADII: P2 = [(APART * GEARS.big) / (GEARS.big + GEARS.small), (APART * GEARS.small) / (GEARS.big + GEARS.small)];
export const LINE = Math.atan2(HOOK[1] - LOWER[1], HOOK[0] - LOWER[0]);
/** Rotation of the hook and its gear about z, and of the gear alone, with a tooth of it in a gap of the big one. */
export const hookTurn = (deg: number): number => -hook(deg) * RAD;
export const pinionTurn = (deg: number): number => LINE + Math.PI - (Math.PI - GEARS.big * (LINE - turnOf(deg))) / GEARS.small;

// --- sewing on and on -------------------------------------------------------------------------------------------------------------------------------------------
export interface Sewing {
  /** Turns of the main shaft. */
  turn: number;
  /** How far the cloth has moved, and where in it the finished holes are, newest first. `bare` ones have no lower thread. */
  cloth: number;
  holes: { at: number; bare: boolean }[];
  /** Length of the stitch in the making. */
  stitch: number;
  bare: boolean;
  speed: number;
}
export const KEPT = 22;
/** Everything so far sewn with the same stitch, `turn` turns after the start. */
export function sewn(turn: number, stitch = STITCH): Sewing {
  const n = Math.floor(turn - START / 360);
  return {
    turn, stitch, bare: false, speed: 0,
    cloth: (n + fed((turn - n) * 360)) * stitch,
    holes: Array.from({ length: KEPT }, (_, i) => ({ at: (n - 1 - i) * stitch, bare: false })),
  };
}
/** Degrees inside the stitch in the making, START to START + 360. */
export const inside = (s: Sewing): number => (s.turn - Math.floor(s.turn - START / 360)) * 360;

/** What the hands want. `rate` in stitches per second, `hand` is where the handwheel is wanted, in turns. */
export interface Wish {
  rate: number;
  hand: number | null;
  stitch: number;
  bare: boolean;
}
export const SLOW = 0.4;
export const FAST = 3;
/** Switched off, the machine goes on until the needle is out and the stitch is tight. */
export const parked = (s: Sewing): boolean => {
  const d = (s.turn % 1) * 360;
  return d > 40 && d < 80;
};
export const calm = (s: Sewing, wish: Wish): boolean => wish.rate === 0 && s.speed === 0 && (wish.hand === null || wish.hand <= s.turn + 1e-6);
export function run(from: Sewing, wish: Wish, dt: number): Sewing {
  let speed = from.speed;
  if (wish.rate > 0) speed += (wish.rate - speed) * Math.min(1, 5 * dt);
  else if (speed > 0) {
    if (parked(from)) speed = Math.max(0, speed - 14 * dt);
    else speed = Math.max(0.6, speed - 5 * dt);
  }
  let turns = speed * dt;
  if (wish.rate === 0 && wish.hand !== null && wish.hand > from.turn) {
    speed = 0;
    turns = Math.min(wish.hand - from.turn, 1.6 * dt);
  }
  return { ...sew(from, turns, wish), speed };
}

/** Distance between the two layers of cloth at `s` (0 is the needle, the seam is on the plus side). The stitches keep them together. */
export function gape(s: number, work: Sewing): number {
  if (s <= 0) return 0.8 * smooth(3.4, 10, -s);
  let [from, to] = [2.4, Infinity];
  for (const { at, bare } of work.holes) {
    if (bare) continue;
    const place = work.cloth - at;
    if (place <= s) from = Math.max(from, place);
    else to = Math.min(to, place);
  }
  // What is older than all we remember was sewn well, unless the last we know is loose.
  if (to === Infinity && !work.holes[work.holes.length - 1].bare) return 0;
  const free = Math.max(0, Math.min(s - from, to - s) - 0.9);
  return 1.9 * (1 - Math.exp(-((free / 3) ** 2)));
}

export function sew(from: Sewing, turns: number, wish: { stitch: number; bare: boolean }): Sewing {
  const s = { ...from };
  let left = Math.max(0, turns);
  while (left > 1e-9) {
    const n = Math.floor(s.turn - START / 360 + 1e-9);
    const end = n + 1 + START / 360;
    const go = Math.min(left, end - s.turn, 1 / 90);
    const [a, b] = [(s.turn - n) * 360, (s.turn + go - n) * 360];
    s.cloth += (fed(b) - fed(a)) * s.stitch;
    s.turn += go;
    left -= go;
    if (s.turn >= end - 1e-9) {
      // This hole is finished, the point meets the cloth for the next one.
      s.holes = [{ at: s.cloth - s.stitch, bare: s.bare }, ...s.holes].slice(0, KEPT);
      [s.stitch, s.bare] = [wish.stitch, wish.bare];
    }
  }
  return s;
}
