import type { P2 } from '../../engine/kit';
import { clamp } from '../../engine/opening';

/**
 * A dishwasher, 60 cm wide. Centimetres, seconds, grams (= millilitres of water), radians.
 * x to the left, y up from the floor, z away from the viewer. The door is on the near side.
 * An arm at angle `a` points to x = cos a, z = sin a. Forwards means that a grows.
 */
export const BOX = { x: 30, high: 82, z: 30 };
export const TUB = { x: 27, floor: 17.5, top: 78, front: -26, back: 27 };
/** Pit in the floor, where the water runs together. */
export const SUMP = { x: 13, r: 8, rim: 15, floor: 7 };
export const G = 981;

// --- arms ----------------------------------------------------------------------------------------------------------------------------------------------------------
export interface Nozzle {
  /** Place on the arm: distance from the middle, below 0 on the other half. */
  at: number;
  /** Leans back by so much against the way of the arm. */
  lean: number;
}
const LEAN = (20 * Math.PI) / 180;
const row = (places: number[]): Nozzle[] => places.map((at, i) => ({ at, lean: i % 3 === 1 ? 0.06 : LEAN }));
export interface ArmPlan {
  y: number;
  long: number;
  nozzles: Nozzle[];
  /** Up to here the water can fly. */
  ceiling: number;
}
export const ARMS: ArmPlan[] = [
  { y: 21.5, long: 24, nozzles: row([5, 9.5, 14, 18.5, 23, -7, -11.5, -16, -20.5, -23.4]), ceiling: 50 },
  { y: 52, long: 22, nozzles: row([6, 11.5, 17, 21, -4, -9, -14, -19]), ceiling: TUB.top - 1 },
];
/** Hole of one nozzle, square centimetres. */
const HOLE = 0.125;
const HOLES = ARMS.reduce((n, a) => n + a.nozzles.length, 0) * HOLE;
/** The pump at full power, millilitres a second (45 litres a minute). */
export const PUMP = 750;
/** So fast the water leaves the nozzles. */
export const jet = (flow: number): number => flow / HOLES;
/** A bearing that rubs a little, and air full of drops: both hold the arm back. */
const RUB = 9e4;
const DRAG = 9e3;
/** Weight times distance squared of an arm full of water. */
const HEAVY = 9e4;

/**
 * What turns the arm. Every nozzle throws its water backwards, and that pushes the nozzle forwards. The faster the arm already is,
 * the less is left of it, because the water has to be taken along first.
 */
export function torque(arm: ArmPlan, flow: number, w: number): number {
  const v = jet(flow);
  return arm.nozzles.reduce((sum, n) => sum + v * HOLE * Math.abs(n.at) * (v * Math.sin(n.lean) - w * Math.abs(n.at)), 0);
}
export function spinUp(arm: ArmPlan, flow: number, w: number): number {
  const push = torque(arm, flow, w) - DRAG * w * Math.abs(w);
  if (w === 0) return Math.abs(push) <= RUB ? 0 : (push - Math.sign(push) * RUB) / HEAVY;
  return (push - Math.sign(w) * RUB) / HEAVY;
}

/** Where water from one nozzle is `t` seconds after it left, for an arm that now stands at `a` and turns with `w`. */
export function jetAt(arm: ArmPlan, n: Nozzle, flow: number, a: number, w: number, t: number): [number, number, number] {
  const then = a - w * t;
  const v = jet(flow);
  const [c, s] = [Math.cos(then), Math.sin(then)];
  // Along with the arm, minus what it is thrown back.
  const side = w * n.at - Math.sign(n.at) * v * Math.sin(n.lean);
  return [c * n.at - s * side * t, arm.y + 1.3 + v * Math.cos(n.lean) * t - (G / 2) * t * t, s * n.at + c * side * t];
}
/** How long the water flies upwards: to the ceiling, or until it has no speed left. */
export function rise(arm: ArmPlan, n: Nozzle, flow: number, to = arm.ceiling): number {
  const up = jet(flow) * Math.cos(n.lean);
  const h = to - arm.y - 1.3;
  const rest = up * up - 2 * G * h;
  return rest <= 0 ? up / G : (up - Math.sqrt(rest)) / G;
}
/** Highest point of a jet. One that leaves at a slant does not get as high. */
export const reaches = (arm: ArmPlan, flow: number, lean = 0): number => arm.y + 1.3 + (jet(flow) * Math.cos(lean)) ** 2 / 2 / G;

// --- dishes ----------------------------------------------------------------------------------------------------------------------------------------------------------
export const PLATE = { r: 12, y: 37.2, lean: 0.12 };
export const PLATES: P2[] = [[13.2, -9], [-13.2, -9], [13.2, 2], [-13.2, 2], [13.2, 13], [-13.2, 13]];
export interface Spot {
  plate: number;
  /** On the plate: to the side and up. */
  u: number;
  v: number;
  size: number;
  kind: number;
  x: number;
  y: number;
  z: number;
}
export const SPOTS: Spot[] = PLATES.flatMap(([x, z], plate) =>
  Array.from({ length: 13 }, (_, i): Spot => {
    const r = PLATE.r * 0.84 * Math.sqrt((i + 0.6) / 13);
    const a = i * 2.39996 + plate * 1.3;
    const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
    return { plate, u, v, size: 0.75 + 0.55 * ((i * 0.618 + plate * 0.37) % 1), kind: (i + plate) % 3, x: x + u, y: PLATE.y + v * Math.cos(PLATE.lean), z: z + v * Math.sin(PLATE.lean) };
  }),
);
/** Glasses and cups stand upside down in the upper basket. */
export const CUPS: P2[] = [[17, -12], [5.5, -12], [-6, -12], [-17.5, -12], [17, 3], [5.5, 3], [-6, 3], [-17.5, 3]];
/** A jet cleans what is so close to it, and takes so long for it. */
const WIDE = 3.6;
export const QUICK = 1.1;

/** How well the jets of an arm clean this place, 0 to 1. Only those count that get up there. */
export function hits(arm: ArmPlan, flow: number, a: number, w: number, x: number, y: number, z: number): number {
  let hit = 0;
  for (const n of arm.nozzles) {
    if (reaches(arm, flow, n.lean) < y) continue;
    const [jx, , jz] = jetAt(arm, n, flow, a, w, rise(arm, n, flow, y));
    const far = Math.hypot(jx - x, jz - z);
    if (far < WIDE) hit = Math.max(hit, 1 - 0.5 * (far / WIDE) ** 2);
  }
  return hit;
}

// --- water -------------------------------------------------------------------------------------------------------------------------------------------------------------
/** In the whole machine. A programme changes it a few times. */
export const WATER = 2800;
/** So much is in pipes and arms once the pump runs, and so long every drop is on its way back. */
const PIPES = 650;
const AIR = 1.15;
const PIT = Math.PI * SUMP.r ** 2 * (SUMP.rim - SUMP.floor);
const FLOOR = { area: 4 * TUB.x * ((TUB.back - TUB.front) / 2), high: TUB.floor - SUMP.rim };
/** Height of the water above the ground for what is left in the pit, and how far it covers the sloping floor, 0 to 1. */
export function levelOf(ml: number): { y: number; cover: number } {
  if (ml <= PIT) return { y: SUMP.floor + ml / (Math.PI * SUMP.r ** 2), cover: 0 };
  const h = Math.min(FLOOR.high, ((3 * (ml - PIT) * FLOOR.high ** 2) / FLOOR.area) ** (1 / 3));
  return { y: SUMP.rim + h, cover: h / FLOOR.high };
}

/** A spoon has slipped through the basket and stands here in the way of the lower arm. */
export const SPOON: P2 = [15.2, -11];
const STOP = Math.atan2(SPOON[1], SPOON[0]) - 0.14;

export class Washer {
  on = false;
  /** Slide: power of the pump. */
  power = 0.85;
  flow = 0;
  /** Angle and speed of both arms. */
  arms = ARMS.map((_, i) => ({ a: i ? 0.9 : 0.5, w: 0 }));
  door = 0;
  open = false;
  /** 1 dirty, 0 clean. */
  dirt = SPOTS.map(() => 1);
  milk = CUPS.map(() => 1);
  /** Water that is on its way outside the pit. */
  away = 0;
  spoon = false;
  /** Way of the water through the pump, millilitres, and angle of the pump wheel as shown. */
  gone = 0;
  wheel = 0;

  get wish(): number {
    return this.on && !this.open && this.door === 0 ? this.power * PUMP : 0;
  }
  get left(): number {
    return WATER - this.away;
  }
  get clean(): number {
    const all = [...this.dirt, ...this.milk];
    return 1 - all.reduce((a, b) => a + b, 0) / all.length;
  }
  get blocked(): boolean {
    return this.spoon && this.arms[0].w === 0 && this.flow > 0;
  }
  get calm(): boolean {
    return this.flow === 0 && this.wish === 0 && this.door === (this.open ? 1 : 0) && this.arms.every((a) => a.w === 0) && this.away === 0;
  }
  dirty(): void {
    this.dirt.fill(1);
    this.milk.fill(1);
  }
  trouble(on: boolean): void {
    this.spoon = on;
    if (on) {
      this.dirty();
      this.open = false;
      // Not inside the arm: it starts well away from the spoon.
      this.arms[0].a = STOP + 1.2;
      this.arms[0].w = 0;
    }
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  private tick(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) <= speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    this.door = go(this.door, this.open ? 1 : 0, 0.9);
    this.flow = go(this.flow, this.wish, this.wish < this.flow ? 1400 : 520);
    this.gone += this.flow * dt;
    this.wheel += (this.flow / PUMP) * 9 * dt;
    const target = this.flow > 0 ? (PIPES + this.flow * AIR) * clamp(this.flow / 200) : 0;
    this.away += (target - this.away) * (1 - Math.exp(-dt / 0.6));
    if (this.flow === 0 && this.away < 2) this.away = 0;

    this.arms.forEach((arm, i) => {
      const was = arm.w;
      arm.w += spinUp(ARMS[i], this.flow, arm.w) * dt;
      // Rubbing stops it, it does not push it back.
      if (was > 0 && arm.w < 0) arm.w = 0;
      const before = arm.a;
      arm.a += arm.w * dt;
      if (i || !this.spoon) return;
      // The spoon stands in the way of both ends of the arm.
      const turns = Math.floor((before - STOP) / Math.PI);
      const wall = STOP + (turns + 1) * Math.PI;
      if (arm.a >= wall) [arm.a, arm.w] = [wall - 1e-9, 0];
    });
    this.wash(dt);
  }
  private wash(dt: number): void {
    if (this.flow < 40) return;
    const strong = clamp(this.flow / PUMP);
    const under = (arm: ArmPlan, i: number, x: number, y: number, z: number): number => hits(arm, this.flow, this.arms[i].a, this.arms[i].w, x, y, z);
    SPOTS.forEach((s, i) => {
      if (this.dirt[i] > 0) this.dirt[i] = Math.max(0, this.dirt[i] - (under(ARMS[0], 0, s.x, s.y, s.z) * strong * dt) / QUICK);
    });
    CUPS.forEach(([x, z], i) => {
      if (this.milk[i] > 0) this.milk[i] = Math.max(0, this.milk[i] - (under(ARMS[1], 1, x, 62, z) * strong * dt) / QUICK / 1.6);
    });
  }
}

// --- the ride: one drop, all the way round ----------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { pump: 0.2, hub: 0.36, nozzle: 0.54, plate: 0.7, floor: 0.88 };
/** Nozzle that the drop takes, and where the arm stands when it leaves it. */
export const GUIDE = 2;
const OUT = Math.atan2(-9.6, 13.2);
/** The arm goes on turning while the drop travels. */
export const rideAngle = (s: number): number => OUT + 4.5 * (s - RIDE.nozzle);
export const rideFlow = 0.85 * PUMP;
