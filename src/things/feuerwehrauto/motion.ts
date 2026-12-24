import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

// Metres, seconds, cubic metres, pascal. The cab is at +x, the jet flies to -x.
const DEG = Math.PI / 180;
const DENSITY = 1000;
const G = 9.81;

/** Water tank: 3 cubic metres. */
export const TANK = { back: -0.55, front: 1.35, floor: 1.53, roof: 2.58, half: 0.75 };
export const FULL = (TANK.front - TANK.back) * (TANK.roof - TANK.floor) * 2 * TANK.half;
export const level = (water: number): number => TANK.floor + ((TANK.roof - TANK.floor) * clamp(water / FULL));

/** The pump at full speed: pressure without any flow, and what it loses with the flow (inside it and in the pipes). */
export const PUMP = { shut: 12e5, loss: 5e8 };
/** Openings at the end of the barrel, square metres: the nozzle, and the bare barrel. */
export const NOZZLE = 4.47e-4;
export const BARREL = 1.414e-3;
export const opening = (bare: number): number => mix(NOZZLE, BARREL, bare);
/** The pressure of the pump goes into the speed of the jet and into the losses; both grow with the square of the flow. */
export const flow = (rpm: number, bare: number): number => rpm * Math.sqrt(PUMP.shut / (DENSITY / 2 / opening(bare) ** 2 + PUMP.loss));
export const speed = (rpm: number, bare: number): number => flow(rpm, bare) / opening(bare);
export const pressure = (v: number): number => (DENSITY / 2) * v * v;

/** The yard is far smaller than a real one: jets fly with a small part of their speed, so the curve fits into the picture. */
export const SHRINK = 4 / speed(1, 0);
export const PIVOT: P2 = [-2.14, 3.04];
/** From the pivot to the end of the bare barrel, and to the tip of the nozzle. */
export const REACH = { bare: 0.56, nozzle: 0.78 };
export const AIM = { low: 8 * DEG, high: 62 * DEG };
export const angleOf = (slide: number): number => mix(AIM.low, AIM.high, clamp(slide));
export const muzzle = (angle: number, bare: number): P2 => {
  const r = mix(REACH.nozzle, REACH.bare, bare);
  return [PIVOT[0] - r * Math.cos(angle), PIVOT[1] + r * Math.sin(angle)];
};
export const FIRE = { x: -5.5, y: 0.35, r: 0.5 };

/** A bit of water in the air. */
export interface Drop {
  from: P2;
  /** Speed in the picture. */
  v: P2;
  age: number;
  /** Cubic metres. */
  much: number;
  /** Which bit it is, counted from the start. */
  n: number;
}
export const flying = ({ from, v, age }: Drop): P2 => [from[0] + v[0] * age, from[1] + v[1] * age - (G / 2) * age * age];
/** Seconds until something that starts at `y` with the upward speed `vy` has fallen to `ground`. */
export const airtime = (y: number, vy: number, ground: number): number => (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0, y - ground))) / G;
export function shot(angle: number, rpm: number, bare: number): Drop {
  const v = speed(rpm, bare) * SHRINK;
  return { from: muzzle(angle, bare), v: [-v * Math.cos(angle), v * Math.sin(angle)], age: 0, much: 0, n: 0 };
}
/** Where a jet comes down. */
export const lands = (angle: number, rpm: number, bare: number, ground = 0): number => {
  const d = shot(angle, rpm, bare);
  return flying({ ...d, age: airtime(d.from[1], d.v[1], ground) })[0];
};
export const hits = (x: number): boolean => Math.abs(x - FIRE.x) < FIRE.r;

// --- inside the pump: metres from its middle, angles from +x towards +y. The wheel turns towards smaller angles. ---------
export const WHEEL = { at: [-1.65, 1.64] as P2, eye: 0.12, out: 0.3, sweep: 1.2, blades: 6 };
export const GUIDE = { from: 0.315, to: 0.405, sweep: 0.55, vanes: 8 };
export const VOLUTE = { inner: 0.42, start: 0.43, grow: 0.14, tongue: Math.PI - 0.28, top: 0.64 };
/** Radius of the casing after the angle `phi` from the tongue. It gets wider, because more and more water joins. */
export const casing = (phi: number): number => VOLUTE.start + (VOLUTE.grow * phi) / (2 * Math.PI);
export const ROUND = 2 * Math.PI - 0.28;
export const OUTLET: P2 = [-(casing(ROUND) + VOLUTE.inner) / 2, VOLUTE.top];
/** The blades lean back: their outer end trails behind. `f` 0 at the eye, 1 at the rim. */
export const blade = (f: number): number => WHEEL.sweep * f ** 0.8;
export const radius = (f: number): number => mix(WHEEL.eye, WHEEL.out, f);
/** Through the fixed vanes and round the casing: `t` 0 at the rim of the wheel, 1 at the outlet; `a` is where it left the wheel. */
export function round(a: number, t: number): P2 {
  // Angle still to go to the outlet, which is at -180 degrees.
  let left = (a + Math.PI) % (2 * Math.PI);
  if (left < 0) left += 2 * Math.PI;
  if (left < 0.5) left += 2 * Math.PI;
  const now = a - left * t;
  const phi = clamp(VOLUTE.tongue - (now - Math.floor((now - VOLUTE.tongue) / (2 * Math.PI)) * 2 * Math.PI) + 2 * Math.PI, 0, ROUND);
  const mid = (VOLUTE.inner + casing(phi)) / 2;
  return [mix(WHEEL.out, mid, smooth(0, Math.min(0.9, 0.9 / left), t)), now];
}

/** Slope of the pipe from the tank to the eye of the wheel, and from the pump to the end of the barrel. */
export const SUCTION: P3[] = [[-0.52, 1.68, 0], [-0.75, 1.67, 0.03], [-1.02, 1.65, 0.27], [-1.35, 1.64, 0.33], [-1.6, 1.64, 0.31], [-1.65, 1.64, 0.12]];
export const riser = (angle: number): P3[] => {
  const [x, y] = PIVOT;
  const on = (r: number): P3 => [x - r * Math.cos(angle), y + r * Math.sin(angle), 0];
  return [[WHEEL.at[0] + OUTLET[0], WHEEL.at[1] + OUTLET[1], 0.07], [x, 2.44, 0.03], [x, 2.66, 0], [x, y - 0.1, 0], on(0.1), on(0.3), on(REACH.bare)];
};

// --- the whole engine ---------------------------------------------------------------------------------------------------
export interface Engine {
  /** Speed of the pump, 0 to 1. */
  rpm: number;
  /** How far the wheel has turned in the picture. */
  turn: number;
  water: number;
  filling: boolean;
  /** 1: the nozzle is off. */
  bare: number;
  aim: number;
  jet: Drop[];
  count: number;
  /** What has come down in the last moment: place and amount. */
  splash: { x: number; much: number; hot: boolean }[];
  heat: number;
  /** Seconds until the wet wood burns again. */
  wet: number;
  rest: number;
}
export const START_AIM = 0.5;
export const parked = (): Engine => ({ rpm: 0, turn: 0, water: 0.86 * FULL, filling: false, bare: 0, aim: START_AIM, jet: [], count: 0, splash: [], heat: 1, wet: 0, rest: 0 });
/** One bit of the jet leaves every so many seconds. */
export const TICK = 1 / 60;
const DRY = 5;
const BURN = 9;
/** So much water puts the fire out: five seconds of the full jet. */
const ENOUGH = 0.1;
const FILL = FULL / 9;
/** The wheel really turns about fifty times a second. In the picture it is slow enough to be followed. */
export const TURNS = 1.5;

const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));
/** Without water the pump only stirs air. */
export const sucks = (water: number): number => smooth(0, 0.04, water);

function tick(s: Engine, dt: number, gas: number, aim: number, bareGoal: number): Engine {
  const rpm = follow(s.rpm, gas, dt * 0.7);
  const bare = follow(s.bare, bareGoal, dt / 0.8);
  const now = follow(s.aim, aim, dt * 0.9);
  const wetness = sucks(s.water);
  const q = flow(rpm, bare) * wetness;
  // Turning very slowly, the wheel lifts no water over the roof.
  const much = rpm > 0.04 ? Math.min(s.water, q * dt) : 0;
  const splash: Engine['splash'] = [];
  let cooled = 0;
  const jet: Drop[] = [];
  for (const d of s.jet) {
    const next = { ...d, age: d.age + dt };
    const [x, y] = flying(next);
    if (y <= FIRE.y && next.v[1] - G * next.age < 0 && hits(x)) {
      splash.push({ x, much: d.much, hot: s.heat > 0.02 });
      cooled += d.much;
    } else if (y <= 0) splash.push({ x, much: d.much, hot: false });
    else jet.push(next);
  }
  if (much > 0) {
    const d = shot(angleOf(now), rpm * Math.sqrt(wetness), bare);
    jet.push({ ...d, much, n: s.count });
  }
  const wet = cooled > 0 ? DRY : Math.max(0, s.wet - dt);
  const heat = cooled > 0 ? Math.max(0, s.heat - cooled / ENOUGH) : wet > 0 ? s.heat : Math.min(1, s.heat + dt / BURN);
  let water = s.water - much;
  let { filling } = s;
  if (filling) {
    water += FILL * dt;
    if (water >= FULL) [water, filling] = [FULL, false];
  }
  return { rpm, turn: s.turn - rpm * TURNS * 2 * Math.PI * dt, water, filling, bare, aim: now, jet, count: s.count + 1, splash, heat, wet, rest: 0 };
}

/** One moment further. The jet is made of equal ticks, so it does not depend on how many pictures are drawn. */
export function step(s: Engine, dt: number, gas: number, aim: number, bare: boolean): Engine {
  let rest = s.rest + dt;
  let next = s;
  const splash: Engine['splash'] = [];
  while (rest >= TICK - 1e-9) {
    next = tick(next, TICK, gas, aim, bare ? 1 : 0);
    splash.push(...next.splash);
    rest -= TICK;
  }
  return { ...next, splash, rest: Math.max(0, rest) };
}
export const calm = (s: Engine, gas: number, aim: number, bare: boolean): boolean =>
  s.rpm === 0 && gas === 0 && !s.filling && !s.jet.length && s.heat === 1 && s.wet === 0 && s.aim === aim && s.bare === (bare ? 1 : 0);

/** The ride needs a jet that comes down in the middle of the fire. */
export const HIT = ((): { rpm: number; angle: number } => {
  const angle = angleOf(START_AIM);
  let [lo, hi] = [0.2, 1];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (lands(angle, mid, 0, FIRE.y) > FIRE.x) lo = mid;
    else hi = mid;
  }
  return { rpm: hi, angle };
})();
