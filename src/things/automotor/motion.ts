import { clamp, smooth } from '../../engine/opening';
import type { P2 } from '../../engine/kit';

/**
 * Four-stroke petrol engine with four cylinders in a row. Centimetres, degrees of the crank, bar; torque in N m,
 * speed in turns per minute. Angles run clockwise as seen from the belt side. A full cycle is 720 degrees:
 * 0 intake, 180 squeeze, 360 push, 540 exhaust.
 */
export const BORE = 7.2;
export const STROKE = 8.4;
export const THROW = STROKE / 2;
export const ROD = 13.3;
export const SQUEEZE = 10.5;
export const CYLINDERS = 4;
/** Where each cylinder is in its cycle when cylinder 1 begins to breathe in. They fire in the order 1, 3, 4, 2. */
export const OFFSET = [0, 180, 540, 360];
/** Piston crown above the pin; top of the crown at its highest place; flat roof of the burning room. */
export const CROWN = 3.2;
export const TOP = THROW + ROD + CROWN;
export const ROOF = TOP + STROKE / (SQUEEZE - 1);

const RAD = Math.PI / 180;
const AREA = (Math.PI / 4) * BORE ** 2;
export const DISPLACEMENT = AREA * STROKE * CYLINDERS;

/** The engine runs this many times slower than a real one, or nobody could see anything. */
export const SLOW = 15;
export const IDLE = 800;
export const FASTEST = 4500;
export const SPARK = 345;

export const VALVES = {
  lift: 0.8,
  inlet: { open: -10, close: 220 },
  outlet: { open: 500, close: 730 },
};
export const CAM = { base: 1.95 };

const wrap = (a: number, full = 720): number => ((a % full) + full) % full;
/** Place of a cylinder in its cycle, 0 to 720. */
export const phase = (angle: number, cylinder: number): number => wrap(angle + OFFSET[cylinder]);

/** Crank pin in the plane u (to the viewer), v (up). */
export const pin = (angle: number): P2 => [THROW * Math.sin(angle * RAD), THROW * Math.cos(angle * RAD)];
/** Height of the piston pin. The rod always keeps its length. */
export const piston = (angle: number): number => THROW * Math.cos(angle * RAD) + Math.sqrt(ROD ** 2 - (THROW * Math.sin(angle * RAD)) ** 2);
/** How far the rod leans, radians. */
export const lean = (angle: number): number => Math.asin((THROW * Math.sin(angle * RAD)) / ROD);
/** Room above the piston, cm³. */
export const volume = (angle: number): number => AREA * (ROOF - CROWN - piston(angle));

/**
 * Lift of a flat tappet over half the opening time `half`: a short strong push, then a long soft slowing down.
 * With one even curve the nose of the cam would have to be hollow.
 */
function hump(fromPeak: number, half: number): number {
  const x = Math.abs(fromPeak) / half;
  if (x >= 1) return 0;
  const soft = 0.75;
  return VALVES.lift * (x < soft ? 1 - x ** 2 / soft : (1 - x) ** 2 / (1 - soft));
}
/** How far a valve is open, cm. */
export function valve(kind: 'inlet' | 'outlet', at: number): number {
  const { open, close } = VALVES[kind];
  const from = wrap(at - (open + close) / 2 + 360) - 360;
  return hump(from, (close - open) / 2);
}
/** Outline of a cam whose nose points down. A flat tappet under it rises exactly by `valve`. */
export function camOutline(kind: 'inlet' | 'outlet', steps = 96): P2[] {
  const { open, close } = VALVES[kind];
  const half = ((close - open) / 4) * RAD; // the camshaft turns half as fast
  const points: P2[] = [];
  for (let i = 0; i < steps; i++) {
    const d = (i / steps) * 2 * Math.PI - Math.PI;
    const e = 1e-4;
    const h = CAM.base + hump(d, half);
    const slope = (hump(d + e, half) - hump(d - e, half)) / (2 * e);
    // Envelope of all positions of the flat tappet.
    points.push([h * Math.sin(d) + slope * Math.cos(d), -h * Math.cos(d) + slope * Math.sin(d)]);
  }
  return points;
}
/** Camshaft angle, degrees, at which a valve of this cylinder is open widest. */
export const camPeak = (kind: 'inlet' | 'outlet', cylinder: number): number => ((VALVES[kind].open + VALVES[kind].close) / 2 - OFFSET[cylinder]) / 2;

// --- gas ---------------------------------------------------------------------------------

/** What is in one cylinder. */
export interface Charge {
  /** Pressure while breathing in, bar: how much mixture is in. */
  fill: number;
  burnt: boolean;
}
/** How far the flame has eaten through the mixture. */
export const flame = (at: number): number => smooth(SPARK, 392, at);
/** Pressure in the cylinder, bar. */
export function pressure(at: number, { fill, burnt }: Charge): number {
  if (at < 180) return fill;
  if (at >= 540) return 1.1;
  const squeezed = fill * (volume(180) / volume(at)) ** 1.3;
  return squeezed * (1 + (burnt ? 2.6 * flame(at) : 0));
}
/** Torque of one cylinder on the crank, N m. */
export function torque(at: number, charge: Charge): number {
  const a = at * RAD;
  const s = THROW * Math.sin(a);
  const lever = s + (s * THROW * Math.cos(a)) / Math.sqrt(ROD ** 2 - s ** 2);
  return (pressure(at, charge) - 1) * AREA * lever * 0.1; // bar cm³ = 0.1 J
}

// --- the engine as a whole -------------------------------------------------------------------

export const WHEELS = { inertia: 0.07, starter: 110, crank: 250 };
/** Friction and everything the engine has to drive, N m. It grows like the wind against a car. */
export const load = (rpm: number): number => 13 + 105 * (rpm / 4000) ** 2;

export interface Engine {
  /** Degrees since the start. */
  angle: number;
  rpm: number;
  /** Ignition and fuel are switched on. */
  on: boolean;
  /** Seconds that the starter still turns. */
  starter: number;
  /** Opening of the throttle, 0 to 1. */
  throttle: number;
  charges: Charge[];
  /** Hand crank, degrees. It only takes the engine along forwards. */
  handle: number;
}
export const START = 172;
export const parked = (): Engine => ({
  angle: START,
  rpm: 0,
  on: false,
  starter: 0,
  throttle: 0,
  handle: 0,
  charges: OFFSET.map((_, i) => ({ fill: 0.95, burnt: phase(START, i) >= 360 })),
});

/** Bring the charges along from one angle to the next. */
function burn(charges: Charge[], from: number, to: number, fill: number, spark: boolean): Charge[] {
  return charges.map((charge, i) => {
    const [a, b] = [phase(from, i), phase(from, i) + to - from];
    let next = charge;
    if (b >= 720) next = { fill, burnt: false };
    if (b % 720 < 180) next = { ...next, fill };
    if (spark && !next.burnt && a < SPARK && b >= SPARK) next = { ...next, burnt: true };
    return next;
  });
}

const HAND = { fastest: 720, catches: 330 };
/**
 * One moment further. `gas` 0 to 1, `spark` is false in the experiment, `hand` is where the hand wants the crank to be
 * (degrees) or null.
 */
export function step(e: Engine, dt: number, gas: number, spark: boolean, hand: number | null): Engine {
  const throttle = e.throttle + clamp(gas - e.throttle, -dt * 4, dt * 4);
  // Turned by hand: slow, so it is shown as fast as it is.
  if (hand !== null && e.rpm < 60 && !e.starter) {
    const way = clamp(hand - e.handle, 0, HAND.fastest * dt);
    const angle = e.angle + way;
    const charges = burn(e.charges, e.angle, angle, 0.95, spark);
    // As with the first cars: turned with a swing, the engine takes over by itself.
    const caught = way / dt > HAND.catches && charges.some((c, i) => c.burnt && !e.charges[i].burnt);
    return { ...e, throttle, angle, charges, handle: e.handle + way, rpm: caught ? WHEELS.crank : 0, on: e.on || caught, starter: 0 };
  }
  if (!e.rpm && !e.starter) return throttle === e.throttle ? e : { ...e, throttle };

  let { angle, rpm, charges, starter } = e;
  starter = rpm > IDLE * 0.6 ? 0 : Math.max(0, starter - dt);
  // Without gas a small bypass keeps it just running.
  const idle = clamp(0.3 + (IDLE - rpm) * 0.0012, 0.2, 0.6);
  const fill = e.on ? Math.max(idle, 0.25 + 0.75 * throttle) : 0.3;
  const real = dt / SLOW;
  const parts = Math.max(1, Math.ceil((Math.max(rpm, WHEELS.crank) * 6 * real) / 4));
  for (let i = 0; i < parts; i++) {
    let sum = -load(rpm);
    charges.forEach((c, k) => (sum += torque(phase(angle, k), c)));
    if (starter) sum += WHEELS.starter * clamp((WHEELS.crank * 1.3 - rpm) / 80);
    rpm = clamp(rpm + ((sum / WHEELS.inertia) * (real / parts) * 30) / Math.PI, 0, FASTEST);
    if (starter) rpm = Math.max(rpm, 60);
    else if (rpm < 40) rpm = 0;
    const next = angle + (rpm * 6 * real) / parts;
    charges = burn(charges, angle, next, fill, spark && e.on);
    angle = next;
  }
  // Stalled: it has to be started again.
  return { ...e, angle, rpm, charges, starter, throttle, on: e.on && (rpm > 0 || starter > 0) };
}

// --- belt ---------------------------------------------------------------------------------------

export const BELT = { pitch: 0.8, small: 22, big: 44, count: 115, axle: 32.68 };
export const wheelRadius = (teeth: number): number => (teeth * BELT.pitch) / (2 * Math.PI);
const [R1, R2] = [wheelRadius(BELT.small), wheelRadius(BELT.big)];
const TILT = Math.asin((R2 - R1) / BELT.axle);
const STRAIGHT = Math.sqrt(BELT.axle ** 2 - (R2 - R1) ** 2);
const RUNS = [R2 * (Math.PI + 2 * TILT), STRAIGHT, R1 * (Math.PI - 2 * TILT), STRAIGHT];
export const BELT_LENGTH = RUNS.reduce((a, b) => a + b);
/** Point on the belt and its direction, `s` cm from where it reaches the big wheel, running clockwise. */
export function belt(s: number, out = 0): { p: P2; turn: number } {
  let rest = wrap(s, BELT_LENGTH);
  // Direction from the centre, clockwise from straight up.
  const at = (y: number, r: number, a: number): { p: P2; turn: number } => ({ p: [(r + out) * Math.sin(a), y + (r + out) * Math.cos(a)], turn: -a });
  const a0 = -Math.PI / 2 - TILT;
  if (rest < RUNS[0]) return at(BELT.axle, R2, a0 + rest / R2);
  rest -= RUNS[0];
  const a1 = Math.PI / 2 + TILT;
  const go = (from: { p: P2; turn: number }, k: number): { p: P2; turn: number } => ({ p: [from.p[0] + k * Math.cos(from.turn), from.p[1] + k * Math.sin(from.turn)], turn: from.turn });
  if (rest < RUNS[1]) return go(at(BELT.axle, R2, a1), rest);
  rest -= RUNS[1];
  if (rest < RUNS[2]) return at(0, R1, a1 + rest / R1);
  rest -= RUNS[2];
  return go(at(0, R1, a1 + Math.PI - 2 * TILT), rest);
}
