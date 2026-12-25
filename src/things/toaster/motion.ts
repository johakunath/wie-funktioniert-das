import { clamp, mix, smooth } from '../../engine/opening';

/** Toaster for two slices in one long slot. Centimetres for places, SI units for forces and heat. */
/** Way of the sled from top to bottom. */
export const TRAVEL = 9;
const G = 9.81;
/** Kilograms: sled with lever, both slices. Newtons of the spring at the top and at the bottom. */
export const SLED = 0.12;
export const BREAD = 0.06;
export const SPRING = { top: 3.6, bottom: 6.4 };
/** Friction in the guide, and a brake that grows with the speed. */
const [RUB, BRAKE] = [0.8, 1.25];
export const pull = (y: number): number => mix(SPRING.top, SPRING.bottom, clamp(-y / TRAVEL, 0, 1.05));
/** What the magnet can hold, as long as current flows and the plate touches it. */
export const MAGNET = 14;

// --- heat --------------------------------------------------------------------------------------------------------------------------------------
export const WATT = 900;
/** All that takes minutes runs twelve times as fast. The jump does not. */
export const HURRY = 12;
const ROOM = 293;
/** Heating wire: surface in square metres, heat it stores per degree. */
const WIRE = { area: 0.0135, store: 5.4 };
const GLOW = 0.8 * 5.67e-8;
/** Share of the heat that reaches the bread, and both sides of both slices in square metres. */
const REACHED = 0.45;
export const FACES = 0.042;
/** Outer two millimetres of a slice: stores heat, holds water, loses heat to the air. */
const CRUST = { store: 1600, water: 0.15, loss: 35 };
const STEAM = 2.26e6;
const BOIL = 373;
/** The timer: a small store of charge fills up through a resistor. The knob changes the resistor. */
export const FARAD = 470e-6;
export const ohm = (knob: number): number => mix(190e3, 390e3, clamp(knob));
export const FULL = 1 - Math.exp(-1);
/** Seconds until the store is full enough, in reality. */
export const timeFor = (knob: number): number => ohm(knob) * FARAD;

export interface Toaster {
  /** Sled: 0 at the top, -TRAVEL at the bottom. The bread can leave it when it jumps. */
  y: number;
  v: number;
  bread: number;
  fall: number;
  held: boolean;
  /** Temperature of the wire and of the bread's surface in kelvin. */
  wire: number;
  heat: number;
  /** Water that is left in the crust, 1 to 0. */
  damp: number;
  /** 0 white, 1 golden brown, 2 dark, 3 black. */
  brown: number;
  /** How full the timer is, 0 to 1 (at 1 it switches off). */
  charge: number;
  /** New slices: 1 to 0, in the middle the old ones are swapped. */
  swap: number;
  /** Counts hard knocks, and how hard the last one was. */
  knocks: number;
  knock: number;
}
export interface Wish {
  plug: boolean;
  /** How far the finger pushes the lever down (0 to 1), above 0 also up. */
  lever: number;
  knob: number;
  /** Experiment: the magnet does not let go. */
  stuck: boolean;
}
export const fresh = (): Toaster => ({ y: 0, v: 0, bread: 0, fall: 0, held: false, wire: ROOM, heat: ROOM, damp: 1, brown: 0, charge: 0, swap: 0, knocks: 0, knock: 0 });
export const wish = (): Wish => ({ plug: false, lever: 0, knob: 0.45, stuck: false });

/** The sled closes the switch only at the very bottom. */
export const closed = (t: Toaster): boolean => t.y < -TRAVEL + 0.25;
export const powered = (t: Toaster, w: Wish): boolean => w.plug && closed(t) && (t.charge < 1 || w.stuck);
/** Slowly when cold, much faster with every ten degrees more. */
export const browning = (kelvin: number): number => 0.028 * Math.exp(-4500 * (1 / kelvin - 1 / 500));
export const smoke = (t: Toaster): number => smooth(1.9, 2.8, t.brown) * smooth(400, 470, t.heat);
export const steam = (t: Toaster): number => (t.heat > BOIL - 6 && t.damp > 0.02 ? 1 : 0);

const heatUp = (t: Toaster, on: boolean, dt: number): void => {
  const n = Math.ceil(dt / 0.25);
  for (let i = 0; i < n; i++) {
    const h = dt / n;
    const away = GLOW * WIRE.area * (t.wire ** 4 - ROOM ** 4);
    t.wire = Math.max(ROOM, t.wire + ((on ? WATT : 0) - away - 0.13 * (t.wire - ROOM)) * (h / WIRE.store));
    const inside = smooth(-3, -7, t.bread);
    let gain = (away * REACHED * inside) / FACES - CRUST.loss * (t.heat - ROOM);
    // First the water has to go. Until then it does not get hotter than boiling water.
    if (t.heat >= BOIL && t.damp > 0 && gain > 0) {
      t.damp = Math.max(0, t.damp - (gain * h) / (CRUST.water * STEAM));
      gain = 0;
    }
    t.heat = Math.max(ROOM, t.heat + (gain * h) / CRUST.store);
    if (t.heat > 390) t.brown = Math.min(3, t.brown + browning(t.heat) * h);
  }
};

export const TICK = 1 / 240;
export function step(from: Toaster, w: Wish, dt: number): Toaster {
  const t = { ...from };
  const n = Math.max(1, Math.round(dt / TICK));
  for (let i = 0; i < n; i++) move(t, w, dt / n);
  const on = powered(t, w);
  heatUp(t, on, dt * HURRY);
  t.charge = on ? Math.min(1, chargeAfter(t.charge, dt * HURRY, w.knob)) : Math.max(0, t.charge - dt * 1.5);
  if (t.swap > 0) {
    const next = Math.max(0, t.swap - dt / 1.6);
    if (t.swap > 0.5 && next <= 0.5) Object.assign(t, { brown: 0, damp: 1, heat: ROOM });
    t.swap = next;
  }
  return t;
}
/** `charge` counts in parts of the level at which it switches off. */
function chargeAfter(charge: number, seconds: number, knob: number): number {
  const volt = charge * FULL;
  return (1 - (1 - volt) * Math.exp(-seconds / timeFor(knob))) / FULL;
}
function move(t: Toaster, w: Wish, dt: number): void {
  const down = clamp(-w.lever);
  const aim = -TRAVEL * smooth(0, 0.85, down);
  const riding = t.bread <= t.y + 1e-6 && t.fall <= t.v + 1e-6;
  // The magnet holds the plate as long as current flows. Pushing the lever up tears it off.
  t.held = powered(t, w) && w.lever < 0.35;
  if (t.held) {
    t.v = t.v < 0 && t.y > -TRAVEL ? t.v : 0;
    if (t.y > -TRAVEL) t.y = Math.max(-TRAVEL, t.y - 12 * dt);
  } else if (down > 0.02 && t.y > aim) {
    // The finger pushes.
    t.v = -Math.min(45, (t.y - aim) * 18 + 4);
    t.y = Math.max(aim, t.y + t.v * dt);
  } else {
    const mass = SLED + (riding ? BREAD : 0);
    const force = pull(t.y) - mass * G - Math.sign(t.v || 1) * RUB - (BRAKE * t.v) / 100;
    t.v += (force / mass) * 100 * dt;
    t.y += t.v * dt;
    if (down > 0.02 && t.y > aim) [t.y, t.v] = [aim, 0];
    if (t.y >= 0) {
      if (t.v > 25) [t.knocks, t.knock] = [t.knocks + 1, clamp(t.v / 130)];
      [t.y, t.v] = [0, t.v > 18 ? -0.22 * t.v : 0];
    }
  }
  if (t.y <= -TRAVEL) {
    if (t.v < -10) [t.knocks, t.knock] = [t.knocks + 1, 0.4];
    [t.y, t.v] = [-TRAVEL, 0];
  }
  // The bread: carried by the sled, or on its own through the air.
  t.fall -= G * 100 * dt;
  t.bread += t.fall * dt;
  if (t.bread <= t.y) [t.bread, t.fall] = [t.y, Math.max(t.v, t.fall < -60 ? -0.15 * t.fall : t.v)];
}
export const calm = (t: Toaster, w: Wish): boolean =>
  !powered(t, w) && t.v === 0 && t.bread === t.y && t.y === (w.lever < -0.02 ? -TRAVEL * smooth(0, 0.85, -w.lever) : 0) && t.swap === 0 && t.wire < 330 && t.heat < 325 && t.charge === 0;

/** How brightly the wire glows, 0 to 1. Below about 800 kelvin one sees nothing. */
export const glowing = (kelvin: number): number => smooth(800, 1120, kelvin);
