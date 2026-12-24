import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * Small escalator. Metres and seconds, seen from the side: u runs uphill, y upwards.
 * Every step hangs on the chain with one axle and stands on a second rail with another.
 */

export const G = 9.81;
/** Depth of a step, and the distance from axle to axle along the chain. */
export const STEP = 0.4;
export const COUNT = 36;
export const LOOP = STEP * COUNT;
/** Three links of the chain for each step, eighteen teeth on the wheels at the ends. */
export const LINK = STEP / 3;
export const TEETH = 18;
export const WHEEL = (TEETH * LINK) / (2 * Math.PI);
export const SLOPE = Math.PI / 6;
export const BEND = 1.0;
export const FLAT = 1.2;
/** Height of the lower chain wheel over the bottom of the pit. */
export const LOW = 0.62;

export const ARC = BEND * SLOPE;
/** Straight part on the slope: as long as it takes for the loop to have a whole number of steps. */
export const RAMP = (LOOP - 2 * Math.PI * WHEEL) / 2 - 2 * FLAT - 2 * ARC;
export const UP = 2 * FLAT + 2 * ARC + RAMP;
const TURN = Math.PI * WHEEL;
export const RISE = 2 * BEND * (1 - Math.cos(SLOPE)) + RAMP * Math.sin(SLOPE);
export const RUN = 2 * FLAT + 2 * BEND * Math.sin(SLOPE) + RAMP * Math.cos(SLOPE);

export interface Spot { u: number; y: number; angle: number }
/** The upper line of the chain, from above the lower wheel to above the upper wheel. */
function line(s: number): Spot {
  const [sin, cos] = [Math.sin(SLOPE), Math.cos(SLOPE)];
  if (s <= FLAT) return { u: s, y: 0, angle: 0 };
  let r = s - FLAT;
  if (r <= ARC) return { u: FLAT + BEND * Math.sin(r / BEND), y: BEND * (1 - Math.cos(r / BEND)), angle: r / BEND };
  r -= ARC;
  const [u1, y1] = [FLAT + BEND * sin, BEND * (1 - cos)];
  if (r <= RAMP) return { u: u1 + r * cos, y: y1 + r * sin, angle: SLOPE };
  r -= RAMP;
  const [u2, y2] = [u1 + RAMP * cos, y1 + RAMP * sin];
  if (r <= ARC) {
    const a = SLOPE - r / BEND;
    return { u: u2 + BEND * (sin - Math.sin(a)), y: y2 + BEND * (Math.cos(a) - cos), angle: a };
  }
  return { u: u2 + BEND * sin + (r - ARC), y: y2 + BEND * (1 - cos), angle: 0 };
}
export const wrap = (s: number): number => ((s % LOOP) + LOOP) % LOOP;
/** Place on the closed chain: up on top, round the upper wheel, back underneath, round the lower wheel. */
export function chain(way: number): Spot {
  const s = wrap(way);
  if (s <= UP) {
    const p = line(s);
    return { u: p.u, y: LOW + WHEEL + p.y, angle: p.angle };
  }
  if (s <= UP + TURN) {
    const a = (s - UP) / WHEEL;
    return { u: RUN + WHEEL * Math.sin(a), y: LOW + RISE + WHEEL * Math.cos(a), angle: -a };
  }
  if (s <= 2 * UP + TURN) {
    const p = line(UP - (s - UP - TURN));
    return { u: p.u, y: LOW - WHEEL + p.y, angle: p.angle - Math.PI };
  }
  const a = (s - 2 * UP - TURN) / WHEEL;
  return { u: -WHEEL * Math.sin(a), y: LOW - WHEEL * Math.cos(a), angle: -Math.PI - a };
}

/** Seen from the chain axle of a step: the axle of the lower rollers, and the back edge of the tread. */
export const REAR: P2 = [-0.32, -0.16];
export const EDGE: P2 = [0.05, 0.09];
export const ROLLER = 0.038;
export const TOP = EDGE[1];
const spin = ([x, y]: P2, a: number): P2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/**
 * Round the wheels at the ends the second rail makes a tighter bend, so the lower rollers trail behind on their own way
 * and no step lifts its back into the floor. Table of the angle for a chain axle that is x past the start of the turn.
 */
const HIGH = WHEEL + REAR[1];
const ARM = Math.hypot(REAR[0], REAR[1]);
export const AFTER = TURN - REAR[0];
const FINE = 400;
const bend = (q: number): P2 => {
  if (q < 0) return [q, HIGH];
  if (q < Math.PI * HIGH) return [HIGH * Math.sin(q / HIGH), HIGH * Math.cos(q / HIGH)];
  return [-(q - Math.PI * HIGH), -HIGH];
};
const TABLE = ((): number[] => {
  const table: number[] = [];
  let q = REAR[0];
  let last = 0;
  for (let i = 0; i <= FINE; i++) {
    const x = (i / FINE) * AFTER;
    const a = x / WHEEL;
    const [u, y] = x < TURN ? [WHEEL * Math.sin(a), WHEEL * Math.cos(a)] : [-(x - TURN), -WHEEL];
    // The rollers are pulled along until the arm of the step fits between the two rails.
    const far = (at: number): number => Math.hypot(u - bend(at)[0], y - bend(at)[1]) - ARM;
    let [low, high] = [q, q + 0.03];
    for (let k = 0; k < 40; k++) {
      const middle = (low + high) / 2;
      if (far(middle) > 0) low = middle;
      else high = middle;
    }
    q = low;
    const [ru, ry] = bend(q);
    let turned = Math.atan2(y - ry, u - ru) - Math.atan2(-REAR[1], -REAR[0]);
    while (turned > last + Math.PI) turned -= 2 * Math.PI;
    table.push((last = turned));
  }
  return table;
})();
const turning = (x: number): number => {
  const i = clamp(x / AFTER) * FINE;
  const k = Math.min(FINE - 1, Math.floor(i));
  return mix(TABLE[k], TABLE[k + 1], i - k);
};

/**
 * How far a step is turned. On top it always lies level, because the second rail has the same shape as the first,
 * only moved aside. `wrong` is the experiment: the second rail runs right beside the first, and the step tilts with it.
 */
export function tilt(way: number, wrong = 0): number {
  const s = wrap(way);
  if (s >= UP && s < UP + AFTER) return turning(s - UP);
  const low = wrap(s - 2 * UP - TURN);
  if (low < AFTER) return turning(low) - (s <= UP ? -Math.PI : Math.PI);
  const { angle } = chain(s);
  return s <= UP ? angle * wrong : angle;
}
export function place(way: number, local: P2, wrong = 0): P2 {
  const { u, y } = chain(way);
  const [a, b] = spin(local, tilt(way, wrong));
  return [u + a, y + b];
}
export const rear = (way: number, wrong = 0): P2 => place(way, REAR, wrong);

/**
 * The front of a step is a part of a circle: the step below moves on a circle around it when the stairs grow out of the flat.
 * So the gap between two steps stays the same everywhere. Points from the tread downwards.
 */
export const GAP = 0.006;
export const riser = (n = 8): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * SLOPE * 1.02;
    return [EDGE[0] - (STEP - GAP) * Math.cos(a), EDGE[1] - (STEP - GAP) * Math.sin(a)];
  });

/** The combs: here the steps come out of the floor and go back into it. */
export const COMB = 0.42;
export const FROM = COMB;
export const TO = UP - COMB;
/** Floor level at the bottom and at the top: level with the treads. */
export const FLOOR = LOW + WHEEL + TOP;

/** The combs lie a little above the treads. */
export const PLATE = 0.03;

/** Height of the handrail over the treads. */
export const RAIL = 0.9;

// --- a suitcase -----------------------------------------------------------------------------------------------------------------
/** Metal on metal grooves: the case slips when the ground is steeper than about 22 degrees. */
export const GRIP = 0.4;
export interface Case {
  /** Place along the chain, and speed over the ground. */
  s: number;
  v: number;
  on: 'steps' | 'floor' | 'gone';
  /** Seconds on the floor. */
  since: number;
  /** Which of the suitcases it is. */
  bag: number;
}
export interface Stairs {
  way: number;
  speed: number;
  wrong: number;
  cases: Case[];
}
export const SPEED = 0.5;
export const parked = (): Stairs => ({ way: 0.13, speed: 0, wrong: 0, cases: [] });
const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));

/** The middle of the tread that is next to a place. */
export function seat(way: number, s: number): number {
  const middle = EDGE[0] - STEP / 2;
  const k = Math.round((s - middle - way) / STEP);
  return way + k * STEP + middle;
}
/** Puts a suitcase on the next free tread at the end where the steps come out. */
export function add(s: Stairs, goal: number, bag = 0): Stairs {
  const up = goal >= 0;
  const from = seat(s.way, up ? FROM + 0.32 : TO - 0.32);
  if (s.cases.some((c) => c.on === 'steps' && Math.abs(c.s - from) < 0.36)) return s;
  return { ...s, cases: [...s.cases, { s: from, v: s.speed, on: 'steps', since: 0, bag }] };
}
const LINGER = 2.2;
export const LEAVE = 0.6;

export function step(s: Stairs, dt: number, goal: number, wrongGoal: number): Stairs {
  let next = s;
  // Friction is a matter of small steps in time.
  const n = Math.max(1, Math.ceil(dt / (1 / 60) - 1e-6));
  for (let i = 0; i < n; i++) next = tick(next, dt / n, goal, wrongGoal);
  return next;
}
function tick(s: Stairs, dt: number, goal: number, wrongGoal: number): Stairs {
  const speed = follow(s.speed, goal * SPEED, dt * 0.6);
  const wrong = follow(s.wrong, wrongGoal, dt / 1.2);
  const way = s.way + speed * dt;
  const cases: Case[] = [];
  for (const c of s.cases) {
    let { s: at, v, on, since } = c;
    const { bag } = c;
    if (on === 'steps') {
      const slope = tilt(at, smooth(0, 1, wrong));
      const pull = -G * Math.sin(slope);
      const hold = GRIP * G * Math.cos(slope);
      const slip = v - speed;
      if (Math.abs(slip) < hold * dt * 1.01 && Math.abs(pull) <= hold) v = speed;
      else v += (pull - Math.sign(slip || pull) * hold) * dt;
      at += v * dt;
      if (wrong === 0 && v === speed) {
        // On level treads it stands in the middle of one step.
        const middle = seat(way, at);
        at += clamp(middle - at, -0.25 * dt, 0.25 * dt);
      }
      if (at > TO + 0.02 || at < FROM - 0.02) [on, since] = ['floor', 0];
    } else {
      since += dt;
      v = follow(v, 0, 0.45 * dt);
      at += v * dt;
      if (since > LINGER + LEAVE) on = 'gone';
    }
    if (on !== 'gone') cases.push({ s: at, v, on, since, bag });
  }
  // Two cases do not fit into each other.
  cases.sort((a, b) => a.s - b.s);
  for (let i = 1; i < cases.length; i++) if (cases[i].s - cases[i - 1].s < 0.24 && cases[i].on === 'steps' && cases[i - 1].on === 'steps') cases[i - 1].s = cases[i].s - 0.24;
  return { way, speed, wrong, cases };
}
/** Where a case stands and how it leans. On the floor beyond the comb it stays level. */
export function stand(s: Stairs, c: Case): Spot & { size: number } {
  const wrong = smooth(0, 1, s.wrong);
  const size = 1 - smooth(LINGER, LINGER + LEAVE, c.since);
  if (c.on === 'floor') {
    const p = chain(clamp(c.s, 0.001, UP - 0.001));
    return { u: p.u, y: p.y + TOP + PLATE, angle: 0, size };
  }
  // Over the comb it is pushed up onto the plate.
  const lift = PLATE * clamp(Math.max(FROM + 0.12 - c.s, c.s - TO + 0.12) / 0.1);
  const p = chain(c.s);
  const ramp: P2 = [p.u - TOP * Math.sin(p.angle * wrong), p.y + TOP * Math.cos(p.angle * wrong)];
  // On proper stairs: the height of the tread it stands on.
  const middle = seat(s.way, c.s);
  const axle = middle - (EDGE[0] - STEP / 2);
  const tread = place(axle, [c.s - axle, TOP]);
  return { u: mix(tread[0], ramp[0], wrong), y: mix(tread[1], ramp[1], wrong) + lift, angle: p.angle * wrong, size };
}
export const calm = (s: Stairs, goal: number, wrongGoal: number): boolean => s.speed === 0 && goal === 0 && s.wrong === wrongGoal && s.cases.every((c) => c.on === 'steps' && c.v === 0);
