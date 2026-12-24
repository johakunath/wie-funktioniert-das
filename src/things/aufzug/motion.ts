import type { P2 } from '../../engine/kit';
import { clamp } from '../../engine/opening';

/** Small house with two floors, metres, kilograms, seconds. The floor of the lower storey is y = 0. */
export const RISE = 2.4;
export const PEOPLE = 8;
export const G = 9.81;
export const MASS = {
  car: 700,
  person: 75,
  load: 630,
  /** Car plus half of the full load. */
  weight: 700 + 315,
  /** Rope that still hangs behind the wheel when the counterweight is gone. */
  rope: 4,
};
export const DRIVE = { speed: 1, pull: 0.5, wheel: 0.28, friction: 0.2 };
/** Speed at which the governor grips its rope, how far the clamps then have to be pulled, and how hard they brake. */
export const CATCH = { speed: 1.15, stroke: 0.05, brake: 0.6 * G };
/** The fall is shown at a fifth of its speed, or nobody would see it. */
export const SLOW = 0.2;
/** Here the car waits before the counterweight is taken away. */
export const TEST = 1.7;

export const WHEEL = { x: -DRIVE.wheel, y: 5.83, r: DRIVE.wheel };
export const GUIDE = { x: -0.79, y: 5.35, r: 0.16 };
/** Where the ropes are fixed, for a car standing at y. */
export const carHook = (y: number): P2 => [0, y + 2.27];
export const weightHook = (y: number): P2 => [GUIDE.x - GUIDE.r, 4 - y];

/** Direction angle of the outer normal where the rope runs straight from the wheel to the guide wheel. */
const LEAVE = ((): number => {
  const [dx, dy] = [GUIDE.x - WHEEL.x, GUIDE.y - WHEEL.y];
  return Math.atan2(dy, dx) - Math.acos((WHEEL.r - GUIDE.r) / Math.hypot(dx, dy));
})();
/** Angle over which the rope lies on the wheel. */
export const WRAP = (LEAVE + 2 * Math.PI) % (2 * Math.PI);

/** The rope from the car over both wheels to the counterweight, as points. */
export function ropeLine(y: number): P2[] {
  const arc = (c: { x: number; y: number; r: number }, from: number, to: number, n: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = from + ((to - from) * i) / n;
      return [c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)];
    });
  return [carHook(y), ...arc(WHEEL, 0, WRAP, 28), ...arc(GUIDE, WRAP, Math.PI, 10), weightHook(y)];
}

/** How much stronger one end of the rope may pull than the other before it slips (Euler and Eytelwein). */
export const GRIP = Math.exp(DRIVE.friction * WRAP);
/** Pull at both ends when the car speeds up by `a`, N. */
export const pulls = (people: number, a: number, weight: boolean): [number, number] => [(MASS.car + people * MASS.person) * (G + a), (weight ? MASS.weight : MASS.rope) * (G - a)];
export const slips = (people: number, a: number, weight: boolean): boolean => {
  const [car, back] = pulls(people, a, weight);
  return Math.max(car / back, back / car) > GRIP;
};
/** Force of the motor at the rim of the wheel, N. Positive lifts the car. */
export const effort = (people: number, a: number, weight = true): number => {
  const [car, back] = pulls(people, a, weight);
  return car - back;
};

export type Mode = 'run' | 'fall' | 'caught';
export interface Lift {
  mode: Mode;
  y: number;
  v: number;
  a: number;
  /** Where the car is going. */
  target: number;
  /** 1 is wide open. */
  doors: number;
  /** 1 is released, 0 holds the wheel. */
  brake: number;
  /** Turn of the wheel, counted in metres of rope. */
  wheel: number;
  /** How far the clamps are pulled in, 0 to 1. */
  clamps: number;
  /** Way of the governor rope: it runs with the car until the governor grips it. */
  governor: number;
  gripped: boolean;
  weight: boolean;
  /** Everybody on the way from the landing, 0, to the place in the car, 1. */
  people: number[];
  /** Seconds the car has been waiting for the experiment. */
  wait: number;
}
export const parked = (aboard = 2): Lift => ({
  mode: 'run',
  y: 0,
  v: 0,
  a: 0,
  target: 0,
  doors: 1,
  brake: 0,
  wheel: 0,
  clamps: 0,
  governor: 0,
  gripped: false,
  weight: true,
  people: Array.from({ length: PEOPLE }, (_, i) => (i < aboard ? 1 : 0)),
  wait: 0,
});
export const aboard = (lift: Lift): number => lift.people.filter((p) => p > 0.55).length;

/** Metres per second of somebody walking, as a share of the way in. */
const WALK = 0.55;
const GAP = 0.24;
const near = (from: number, to: number, by: number): number => from + clamp(to - from, -by, by);

/** `hand`: 1 up, -1 down, 0 nothing. `wanted` people in the car. `weight` false takes the counterweight away. */
export function step(lift: Lift, dt: number, hand: number, wanted: number, weight: boolean): Lift {
  const s: Lift = { ...lift, people: [...lift.people] };
  const count = aboard(s);

  if (s.mode === 'fall') {
    const t = dt * SLOW;
    const mass = MASS.car + count * MASS.person;
    // The rope drags over the standing wheel and still holds back a little.
    let a = -G + (MASS.rope * G * GRIP) / mass;
    if (s.clamps >= 1) a = CATCH.brake;
    s.v += a * t;
    if (s.clamps >= 1 && s.v >= 0) {
      s.v = 0;
      a = 0;
      s.mode = 'caught';
    }
    s.a = a;
    s.y += s.v * t;
    if (-s.v >= CATCH.speed) s.gripped = true;
    if (s.gripped) s.clamps = Math.min(1, s.clamps - (s.v * t) / CATCH.stroke);
    else s.governor += s.v * t;
    return s;
  }
  if (s.mode === 'caught') {
    s.brake = near(s.brake, hand ? 1 : 0, dt * 4);
    // The motor turns the wheel, but the rope only slides.
    if (s.brake === 1) s.wheel += hand * DRIVE.speed * dt;
    if (weight) {
      s.weight = true;
      s.mode = 'run';
      s.gripped = false;
      s.target = RISE;
    }
    return s;
  }

  if (weight) s.wait = 0;
  if (!weight) s.target = TEST;
  else if (s.target === TEST) s.target = RISE;
  else if (hand > 0.15) s.target = RISE;
  else if (hand < -0.15) s.target = 0;

  const there = Math.abs(s.y - s.target) < 1e-6 && s.v === 0;
  const landing = there && s.target !== TEST;
  // People only walk through open doors, one after the other.
  let walking = false;
  s.people.forEach((p, i) => {
    const goal = !weight ? Math.round(p) : i < wanted ? 1 : 0;
    // Somebody in the doorway always finishes the way, everybody else waits for the doors.
    if (p === goal || !(s.doors === 1 && s.v === 0)) return;
    walking = true;
    let next = near(p, goal, WALK * dt);
    const before = s.people[i - 1] ?? 1;
    const after = s.people[i + 1] ?? 0;
    if (goal > p && before < 1) next = Math.max(p, Math.min(next, before - GAP));
    if (goal < p && after > 0) next = Math.min(p, Math.max(next, after + GAP));
    s.people[i] = next;
  });

  if (there) {
    s.brake = near(s.brake, 0, dt * 4);
    s.a = 0;
    if (landing) s.doors = near(s.doors, 1, dt * 0.9);
    else if (!weight) {
      s.wait += dt;
      if (s.wait > 0.7) {
        s.weight = false;
        s.wait = 0;
        if (slips(count, 0, false)) s.mode = 'fall';
      }
    }
    return s;
  }
  if (walking) return s;
  if (s.doors > 0) {
    s.doors = near(s.doors, 0, dt * 0.9);
    return s;
  }
  s.brake = near(s.brake, 1, dt * 4);
  if (s.brake < 1) return s;
  const way = s.target - s.y;
  // As fast as it can still stop in time.
  const wish = Math.sign(way) * Math.min(DRIVE.speed, Math.sqrt(2 * DRIVE.pull * Math.abs(way)));
  const v = near(s.v, wish, DRIVE.pull * dt * 1.02);
  s.a = (v - s.v) / dt;
  s.v = v;
  const move = v * dt;
  if (Math.abs(way) < 0.002 || (Math.sign(move) === Math.sign(way) && Math.abs(move) >= Math.abs(way))) {
    s.wheel += way;
    s.governor += way;
    s.y = s.target;
    s.v = s.a = 0;
  } else {
    s.y += move;
    s.wheel += move;
    s.governor += move;
  }
  // Going up frees the clamps.
  if (s.clamps > 0) s.clamps = Math.max(0, s.clamps - Math.max(0, move) / CATCH.stroke);
  return s;
}
