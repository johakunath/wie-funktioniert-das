import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/** Jet engine of a medium airliner, in metres and seconds. The axis is x, the air goes in at +x (left on the screen) and leaves at -x. */

// --- outlines: [place on the axis, radius], from the front to the back ---------------------------------------------------------------------------------------
type Line = P2[];
export const DUCT: Line = [[1.62, 0.87], [1.5, 0.79], [1.3, 0.765], [0.95, 0.785], [0.6, 0.79], [0.2, 0.81], [-0.3, 0.81], [-0.75, 0.77], [-1.1, 0.7]];
export const SKIN: Line = [[1.62, 0.87], [1.56, 0.95], [1.4, 1.0], [1.1, 1.05], [0.6, 1.08], [0, 1.06], [-0.3, 1.02], [-0.7, 0.9], [-1.1, 0.725]];
export const COWL: Line = [[0.45, 0.445], [0.38, 0.475], [0.1, 0.51], [-0.4, 0.55], [-0.8, 0.56], [-1.1, 0.53], [-1.45, 0.457], [-1.62, 0.407]];
export const OUTER: Line = [[0.45, 0.44], [0.1, 0.385], [0, 0.35], [-0.08, 0.325], [-0.6, 0.262], [-0.68, 0.27], [-0.75, 0.345], [-0.95, 0.345], [-1.0, 0.325], [-1.1, 0.335], [-1.45, 0.42], [-1.78, 0.345]];
export const INNER: Line = [[0.45, 0.335], [0.1, 0.305], [0, 0.265], [-0.08, 0.2], [-0.6, 0.222], [-0.68, 0.215], [-0.75, 0.175], [-0.95, 0.175], [-1.0, 0.25], [-1.1, 0.25], [-1.45, 0.265], [-1.78, 0.2], [-2.1, 0]];
export const HUB: Line = [[1.28, 0], [1.2, 0.085], [1.08, 0.165], [0.92, 0.235], [0.68, 0.3], [0.45, 0.335]];
export function along(line: Line, x: number): number {
  let i = 1;
  while (i < line.length - 1 && x < line[i][0]) i++;
  const [[a, r], [b, q]] = [line[i - 1], line[i]];
  return mix(r, q, clamp((x - a) / (b - a)));
}

// --- wheels with blades ------------------------------------------------------------------------------------------------------------------------------------------
export interface Wheel { x: number; count: number; /** Turns with the big fan, or with the inner shaft of the compressor. */ slow: boolean; kind: 'fan' | 'press' | 'turbine' }
export const WHEELS: Wheel[] = [
  { x: 0.8, count: 24, slow: true, kind: 'fan' },
  ...[0.36, 0.25, 0.14].map((x): Wheel => ({ x, count: 26, slow: true, kind: 'press' })),
  ...[0, 1, 2, 3, 4, 5, 6].map((i): Wheel => ({ x: -0.12 - i * 0.075, count: 20, slow: false, kind: 'press' })),
  { x: -1.05, count: 22, slow: false, kind: 'turbine' },
  ...[-1.18, -1.3, -1.42].map((x): Wheel => ({ x, count: 30, slow: true, kind: 'turbine' })),
];

// --- speeds at 100 percent (CFM56-7B) --------------------------------------------------------------------------------------------------------------------------------
export const RPM = { fan: 5175, core: 14460 };
/** Everything that turns and flows is shown this many times slower. */
export const SLOW = 160;
export const IDLE = { fan: 0.22, core: 0.6 };
export const FULL = { fan: 0.95, core: 0.97 };

// --- air and thrust --------------------------------------------------------------------------------------------------------------------------------------------------
/** Kilograms of air every second at full thrust, how many times more goes round the core than through it, and how fast it leaves (m/s). */
export const AIR = { all: 345, round: 5.3, cold: 275, hot: 385 };
const core = AIR.all / (1 + AIR.round);
export const MOST = { fan: (AIR.all - core) * AIR.cold, core: core * AIR.hot };
export const THRUST = MOST.fan + MOST.core; // newtons
/** What of the cold air still pushes when it is thrown forwards. */
export const BACK = -0.6;

export class Jet {
  on = false;
  /** Thrust lever, 0 is idle. */
  lever = 0;
  /** Reverser: wanted, and how far it is open. */
  wish = false;
  rev = 0;
  /** The flame has gone out and nobody lights it again. */
  out = false;
  /** Speeds of the two shafts as a share of 100 percent, and how far they have turned, in turns as they are shown. */
  fan = 0;
  core = 0;
  turnFan = 0;
  turnCore = 0;
  flame = 0;
  fuel = 0;
  starter = false;
  /** How far the air has come: share of the whole way at full speed. */
  cold = 0;
  hot = 0;
  /** The engine pulls at its mount. */
  shove = 0;
  time = 0;

  copy(): Jet {
    return Object.assign(new Jet(), this);
  }
  /** Push forwards, as a share of all thrust. */
  get thrust(): { fan: number; core: number } {
    const f = (this.fan / FULL.fan) ** 2 * mix(1, BACK, smooth(0.3, 0.9, this.rev));
    const c = this.flame * clamp((this.core - 0.3) / (FULL.core - 0.3)) ** 2;
    return { fan: (f * MOST.fan) / THRUST, core: (c * MOST.core) / THRUST };
  }
  get calm(): boolean {
    return !this.on && this.fan === 0 && this.core === 0 && this.flame === 0 && this.rev === (this.wish ? 1 : 0) && Math.abs(this.shove) < 1e-4;
  }
  step(dt: number): void {
    this.time += dt;
    // The starter spins the core. Fuel comes when there is enough air, the starter lets go when the turbine is strong enough.
    this.starter = this.on && this.core < (this.starter ? 0.5 : 0.2);
    const lit = this.on && !this.out && this.core > 0.2;
    this.flame = lit ? Math.min(1, this.flame + dt / 0.5) : Math.max(0, this.flame - dt / 0.35);
    // Doors that are still moving keep the engine at idle, and with them open it never gets full thrust.
    const moving = this.rev !== (this.wish ? 1 : 0);
    const lever = moving ? 0 : this.lever * (this.wish ? 0.9 : 1);
    this.fuel = mix(IDLE.core, FULL.core, clamp(lever)) ** 3 + DRAG * mix(IDLE.core, FULL.core, clamp(lever));
    // Core: what the turbine gives against what the compressor takes.
    const gives = this.flame * this.fuel * smooth(0.1, 0.45, this.core) + (this.starter ? 0.34 * clamp(1 - (this.core - 0.16) / 0.12) : 0);
    const takes = this.core ** 3 + DRAG * this.core + (this.core > 0 ? (this.starter ? 0.008 : RUB) : 0);
    this.core = Math.max(0, this.core + ((gives - takes) / 4.2) * dt);
    if (gives === 0 && this.core < 0.004) this.core = 0;
    // Fan: driven by what is left in the gas behind the first turbine.
    const pull = this.flame * fanAt(this.core);
    this.fan = pull > this.fan ? this.fan + (pull - this.fan) * (1 - Math.exp(-dt / 1.1)) : Math.max(pull, this.fan - (this.fan ** 2 / 2.4 + 0.004) * dt);
    if (this.rev < (this.wish ? 1 : 0) && this.fan < 0.4) this.rev = Math.min(1, this.rev + dt / 1.8);
    if (this.rev > (this.wish ? 1 : 0) && this.fan < 0.4) this.rev = Math.max(0, this.rev - dt / 1.8);

    this.turnFan += ((this.fan * RPM.fan) / 60 / SLOW) * dt;
    this.turnCore += ((this.core * RPM.core) / 60 / SLOW) * dt;
    this.cold += ((this.fan / FULL.fan) * dt) / COLD.time / SLOW;
    this.hot += ((this.core / FULL.core) * dt) / HOT.time / SLOW;
    const { fan, core } = this.thrust;
    this.shove += ((fan + core) * 0.07 - this.shove) * (1 - Math.exp(-dt / 0.5));
    if (this.fan === 0 && Math.abs(this.shove) < 2e-4) this.shove = 0;
  }
}
const DRAG = 0.05;
/** Bearings and gears: they stop the shaft in the end. */
const RUB = 0.035;
/** Speed of the fan that goes with a speed of the core. */
export const fanAt = (n: number): number => (n < IDLE.core ? IDLE.fan * (n / IDLE.core) ** 2 : mix(IDLE.fan, FULL.fan, (n - IDLE.core) / (FULL.core - IDLE.core)));

// --- way of the air ------------------------------------------------------------------------------------------------------------------------------------------------------
export const START = 2.75;
export const END = -3.3;
/** Speed in metres a second at full thrust. */
const COLD_SPEED: Line = [[START, 45], [1.6, 140], [0.8, 165], [0, 170], [-0.7, 200], [-1.1, AIR.cold], [END, 230]];
const HOT_SPEED: Line = [[START, 45], [1.6, 140], [0.4, 160], [-0.08, 150], [-0.6, 130], [-0.75, 45], [-0.92, 80], [-1.02, 260], [-1.45, 240], [-1.78, AIR.hot], [END, 320]];
/** Place on the axis for a share of the whole time, and the time it takes. */
function clock(speed: Line): { time: number; at(share: number): number } {
  const steps = 600;
  const times = [0];
  for (let i = 0; i < steps; i++) times.push(times[i] + (START - END) / steps / along(speed, mix(START, END, (i + 0.5) / steps)));
  const time = times[steps];
  return {
    time,
    at(share) {
      const t = clamp(share) * time;
      let [a, b] = [0, steps];
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (times[m] > t) b = m;
        else a = m;
      }
      return mix(START, END, (a + (t - times[a]) / (times[b] - times[a] || 1)) / steps);
    },
  };
}
export const COLD = clock(COLD_SPEED);
export const HOT = clock(HOT_SPEED);

/** The part of the big stream that goes round the core lies outside this radius at the fan. */
const SPLIT = 0.44;
const wide = (x: number): number => 1 + 0.42 * smooth(1.45, START, x);
/** Radius of the air at x. `u` is 0 at the inner and 1 at the outer edge of its stream; equal steps of u carry equal amounts of air. */
export function coldAt(x: number, u: number): number {
  const inner = x > 0.45 ? mix(SPLIT, along(HUB, x) * 1.35, smooth(0.8, 1.3, x)) : x > -1.1 ? along(COWL, x) : along(COWL, x) + 0.02;
  const outer = x > -1.1 ? along(DUCT, x) : mix(0.7, 0.9, (-1.1 - x) / 2.2);
  const [a, b] = [inner + 0.02, outer - 0.03];
  return Math.sqrt(mix(a * a, b * b, u)) * wide(x);
}
export function hotAt(x: number, u: number): number {
  const inner = x > 0.45 ? along(HUB, x) : along(INNER, x);
  const outer = x > 0.45 ? mix(SPLIT, along(HUB, x) * 1.35 + 0.03, smooth(0.8, 1.3, x)) : x > -1.78 ? along(OUTER, x) : mix(0.345, 0.42, (-1.78 - x) / 1.6);
  const [a, b] = [inner + 0.015, outer - 0.015];
  return Math.sqrt(mix(a * a, b * b, u)) * wide(x);
}
/** With the reverser open the cold air is turned round at the doors and leaves through the side. */
export const DOORS = -0.7;
/** The sleeve slides back this far, the doors turn at its front edge. */
export const SLIDE = 0.34;
export function backAt(x: number, u: number): P2 {
  if (x > -0.4) return [x, coldAt(x, u)];
  const t = (-0.4 - x) / (-0.4 - END);
  const r = coldAt(-0.4, u);
  const turn = smooth(0, 0.16, t) * 2.45; // from straight back to slanting forwards
  const way = Math.min(t, 0.16) * 2.9;
  const out = Math.max(0, t - 0.16) * 1.9;
  return [-0.4 - way * Math.cos(turn / 2) * 0.55 - out * Math.cos(2.45), r + way * Math.sin(turn / 2) * 1.3 + out * Math.sin(2.45)];
}
/** Temperature of the hot stream in degrees, with the flame burning. */
const HEAT: Line = [[START, 15], [0.45, 15], [0, 110], [-0.6, 480], [-0.72, 500], [-0.9, 1400], [-1.05, 1250], [-1.45, 600], [-1.78, 480], [END, 300]];
export const heatAt = (x: number, flame: number, core: number): number => mix(15, mix(Math.min(along(HEAT, x), 480 * smooth(0.45, -0.6, x) + 15), along(HEAT, x), flame), clamp(core / 0.6));

// --- the ride -------------------------------------------------------------------------------------------------------------------------------------------------------------------
export const STOPS: [number, number][] = [[0, 2.45], [0.17, 1.02], [0.44, -0.33], [0.63, -0.84], [0.8, -1.13], [1, -2.75]];
/** A bit of air above the axis, just behind the cut. */
export function rideAt(s: number): { at: P3; x: number } {
  let i = 1;
  while (i < STOPS.length - 1 && s > STOPS[i][0]) i++;
  const [[a, xa], [b, xb]] = [STOPS[i - 1], STOPS[i]];
  const x = mix(xa, xb, clamp((s - a) / (b - a)));
  const r = hotAt(x, 0.5);
  return { x, at: [x, r * Math.cos(0.16), r * Math.sin(0.16)] };
}
