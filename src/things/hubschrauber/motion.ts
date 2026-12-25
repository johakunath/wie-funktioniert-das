import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A light helicopter. Metres, seconds, kilograms, newtons. The nose points to +x, up is y. Angles about y grow as three.js turns: from above against the clock.
 * That is also the way the rotor turns.
 */
export const G = 9.81;
const AIR = 1.225;
export const MASS = 1100;
export const RADIUS = 5.03;
export const BLADES = 3;
export const CHORD = 0.254;
/** 400 turns a minute. The tail rotor and the engine follow from the teeth. */
export const OMEGA = (400 * 2 * Math.PI) / 60;
export const TEETH = { pinion: 11, crown: 57, tailBig: 31, tailSmall: 27 };
export const TAIL_RATIO = (TEETH.crown / TEETH.pinion) * (TEETH.tailBig / TEETH.tailSmall);
export const TAIL = { radius: 0.74, blades: 2, chord: 0.13, arm: 5.9 };
/** Rotors and air are shown so much slower, or one would see nothing but a blur. */
export const SLOW = 6;

const AREA = Math.PI * RADIUS ** 2;
const TIP = OMEGA * RADIUS;
const SOLID = (BLADES * CHORD) / (Math.PI * RADIUS);
const SLOPE = 5.7;

// --- the rotor pushes air down, the air pushes the rotor up --------------------------------------------------------------------------------------------
/** Speed of the air through the rotor, from the push it gets. `up` is how fast the helicopter climbs. */
export const wind = (lift: number, up = 0): number => -up / 2 + Math.sqrt((up * up) / 4 + Math.max(0, lift) / (2 * AIR * AREA));
/** So steep the blades have to stand for this lift. */
export const pitchFor = (lift: number, up = 0): number => 3 * ((2 * lift) / (AIR * AREA * TIP ** 2 * SOLID * SLOPE) + (wind(lift, up) + up) / TIP / 2);
/** And the lift for a given angle. */
export function liftOf(pitch: number, up = 0, speed = 1): number {
  let [low, high] = [0, 5 * MASS * G];
  for (let i = 0; i < 26; i++) {
    const mid = (low + high) / 2;
    if (pitchFor(mid, up) < pitch) low = mid;
    else high = mid;
  }
  return ((low + high) / 2) * speed * speed;
}
/** What the engine has to give, watts: press the air down, and drag the blades through it. */
export const power = (lift: number, up = 0): number => 1.15 * lift * (wind(lift, up) + up) + (AIR * AREA * TIP ** 3 * SOLID * 0.01) / 8;
/** With the same force that turns the rotor, the rotor turns the cabin the other way. */
export const twist = (lift: number, up = 0): number => power(lift, up) / OMEGA;
export const HOVER = pitchFor(MASS * G);

// --- the swash plate --------------------------------------------------------------------------------------------------------------------------------------
/** The horn on a blade, how far from the mast its rod stands, and how far ahead of the blade. */
export const HORN = { arm: 0.22, out: 0.3, ahead: Math.asin(0.22 / 0.3) };
/** Here a blade can swing up and down. The end of the horn lies on the same line, so swinging does not turn the blade. */
export const HINGE = HORN.out * Math.cos(HORN.ahead);
/** The blades are drawn turned about twice as far as they are, or nobody would see it. */
export const SHOWN = 2.2;
export interface Plate {
  /** How far it is pushed up, and how high it stands at its highest side, metres. */
  up: number;
  tilt: number;
  /** Where its highest side is, seen from the nose. */
  at: number;
}
/** `lean`: how far the turning blades should lean against the mast, `[forward, towards +z]`. A blade answers a quarter turn late, so the plate leans early. */
export function plateFor(pitch: number, lean: [number, number]): Plate {
  const much = Math.hypot(...lean);
  // The blades are highest on the side they lean away from.
  const high = Math.atan2(lean[1], -lean[0]);
  return { up: HORN.arm * Math.sin(SHOWN * pitch), tilt: HORN.arm * Math.sin(SHOWN * much), at: high - Math.PI / 2 + HORN.ahead };
}
/** Height of the plate below the rod that stands at this angle. */
export const plateAt = (p: Plate, angle: number): number => p.up + p.tilt * Math.cos(angle - p.at);
/** The rod turns the blade: its angle as drawn. */
export const bladePitch = (p: Plate, blade: number): number => Math.asin(clamp(plateAt(p, blade + HORN.ahead) / HORN.arm, -1, 1));
/** How high the blade stands at this angle: all a little up from the pull, higher on one side when they lean. */
export const flap = (blade: number, lean: [number, number], lift: number): number => mix(-0.025, 0.045, lift / (MASS * G)) + Math.hypot(...lean) * Math.cos(blade - Math.atan2(lean[1], -lean[0]));

// --- flying ------------------------------------------------------------------------------------------------------------------------------------------------
const TURNS = 2800; // how hard the cabin is to turn, kg m2
export const TOP = 5;
export const RANGE: [number, number] = [4.2, 2.6];
/** The cabin hangs from the rotor and swings about this height. */
export const PIVOT = 2;
/** Height at which it waits after it has been switched on. */
export const WAIT = 1.6;
const go = (from: number, to: number, step: number): number => (Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step);

export class Heli {
  on = false;
  /** Speed of the rotor, 0 to 1, and how far it has turned. */
  speed = 0;
  turn = 0.35;
  /** Place above the ground and speed. */
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  rate = 0;
  /** Where the lift points and how the cabin hangs: forward, and towards +z. */
  disc: [number, number] = [0, 0];
  cabin: [number, number] = [0, 0];
  pitch = 0;
  /** Push of the tail rotor, newtons. */
  tail = 0;
  want = 0;
  hand = { up: 0, go: 0, turn: 0 };
  without = false;
  /** 1 when the tail rotor is gone. */
  gone = 0;

  get flies(): boolean {
    return this.y > 0.02;
  }
  get lift(): number {
    return this.speed < 0.02 ? 0 : liftOf(this.pitch, this.vy, this.speed);
  }
  /** Lean of the blades against the mast. */
  get lean(): [number, number] {
    return [this.disc[0] - this.cabin[0], this.disc[1] - this.cabin[1]];
  }
  get plate(): Plate {
    return plateFor(this.pitch, this.lean);
  }
  get calm(): boolean {
    return !this.on && this.speed === 0 && !this.flies && this.gone === (this.without ? 1 : 0) && this.pitch === 0;
  }

  step(real: number): void {
    const n = Math.max(1, Math.ceil(real / 0.017));
    for (let i = 0; i < n; i++) this.tick(real / n);
  }

  private tick(dt: number): void {
    this.speed = go(this.speed, this.on || this.flies ? 1 : 0, dt / (this.on ? 4 : 6));
    this.turn += (OMEGA / SLOW) * this.speed * dt;
    this.gone = go(this.gone, this.without ? 1 : 0, dt / 1.2);
    const ready = this.speed > 0.98;
    // The hand moves the height it should have. Without a tail rotor nobody flies high.
    const highest = this.without ? 2.2 : TOP;
    if (!this.on) this.want = 0;
    else if (ready) this.want = clamp(this.want + this.hand.up * 1.9 * dt, 0, highest);

    // Up and down: the pilot sets the blades so that lift and weight fit.
    const climb = clamp(1.6 * (this.want - this.y), -1.4, 1.8);
    const tilt = Math.cos(this.disc[0]) * Math.cos(this.disc[1]);
    const force = this.want === 0 && !this.flies ? 0 : (MASS * (G + clamp(2.6 * (climb - this.vy), -2.5, 2.5))) / tilt;
    this.pitch = go(this.pitch, ready && force ? pitchFor(force, this.vy) : 0, 0.12 * dt);
    const lift = this.lift;
    this.vy += ((lift * tilt) / MASS - G) * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      this.vy = Math.max(0, this.vy);
    }

    this.steer(dt, lift);
    this.spin(dt, lift);
  }

  /** Forwards and sideways: tilt the lift a little, and it pulls that way. */
  private steer(dt: number, lift: number): void {
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    let [ax, az] = [0, 0];
    if (this.flies) {
      const fast = this.gone > 0 ? 0 : 2.6 * this.hand.go;
      const [vx, vz] = [fast * c, -fast * s];
      const [wx, wz] = [clamp(vx, -(this.x + RANGE[0]), RANGE[0] - this.x), clamp(vz, -(this.z + RANGE[1]), RANGE[1] - this.z)];
      // Close to the ground gently, or the tail would touch it.
      const most = mix(0.3, 1.8, smooth(0.2, 1.5, this.y));
      [ax, az] = [clamp(1.3 * (wx - this.vx), -most, most), clamp(1.3 * (wz - this.vz), -most, most)];
    }
    // Seen from the cabin: forward, and to its +z side. There the tail rotor pushes too, so it always hangs a little askew.
    const forward = ax * c - az * s;
    const side = ax * s + az * c - this.tail / MASS;
    const pull = Math.max(0.4 * G, lift / MASS);
    const aim = this.flies ? [Math.asin(clamp(forward / pull, -0.3, 0.3)), Math.asin(clamp(side / pull, -0.3, 0.3))] : [0, 0];
    for (const k of [0, 1] as const) {
      this.disc[k] = go(this.disc[k], aim[k], 0.45 * dt);
      const old = this.cabin[k];
      this.cabin[k] += (this.disc[k] - old) * (1 - Math.exp(-(this.flies ? 1.7 : 5) * dt));
      if (Math.abs(this.cabin[k] - this.disc[k]) < 1e-5) this.cabin[k] = this.disc[k];
    }
    if (!this.flies) {
      this.vx = go(this.vx, 0, 4 * dt);
      this.vz = go(this.vz, 0, 4 * dt);
    } else {
      const f = (lift / MASS) * Math.sin(this.disc[0]);
      const q = (lift / MASS) * Math.sin(this.disc[1]) + this.tail / MASS;
      this.vx += (f * c + q * s) * dt;
      this.vz += (-f * s + q * c) * dt;
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
  }

  /** The rotor twists the cabin, the tail rotor holds against it. */
  private spin(dt: number, lift: number): void {
    const load = lift > 1 ? twist(lift, this.vy) * this.speed : 0;
    const wish = this.flies ? this.hand.turn * 1 : 0;
    const need = (load + TURNS * 2.5 * (wish - this.rate)) / TAIL.arm;
    this.tail = this.gone > 0.02 || !this.speed ? 0 : go(this.tail, clamp(need, -700, 1500) * this.speed, 2500 * dt);
    const torque = this.tail * TAIL.arm - load - 480 * this.rate * Math.abs(this.rate);
    // On the ground the skids hold on to it, as long as enough weight rests on them.
    const grip = this.flies ? 0 : 0.5 * Math.max(0, MASS * G - lift) * 1.1;
    if (grip && Math.abs(torque) < grip) this.rate = go(this.rate, 0, (dt * (grip - Math.abs(torque))) / TURNS + 1.2 * dt);
    else this.rate += (torque / TURNS) * dt;
    this.yaw += this.rate * dt;
  }
}

/** So steep the blades of the tail rotor stand. */
export function tailPitch(push: number): number {
  const area = Math.PI * TAIL.radius ** 2;
  const tip = OMEGA * TAIL_RATIO * TAIL.radius;
  const solid = (TAIL.blades * TAIL.chord) / (Math.PI * TAIL.radius);
  const through = Math.sign(push) * Math.sqrt(Math.abs(push) / (2 * AIR * area));
  return 3 * ((2 * push) / (AIR * area * tip ** 2 * solid * SLOPE) + through / tip / 2);
}

// --- the air ------------------------------------------------------------------------------------------------------------------------------------------------
/** Speed of the air at a distance below the rotor (above it: negative), as a share of the speed in the rotor. It ends twice as fast. */
export const rush = (below: number): number => 1 + below / Math.hypot(below, RADIUS);
/** The faster it gets, the narrower the stream. */
export const narrow = (below: number): number => 1 / Math.sqrt(rush(below));
/** Height of the rotor above the skids. */
export const HUB = 3.05;
const HIGH = 3.2;
/** Close above the ground the stream turns outwards. */
export const BEND = 1.3;
/** So far a gust can be seen running over the ground. */
const AWAY = 5.5;

export interface Puff {
  /** Its place in the rotor, 0 middle to 1 tip, and the direction. */
  lane: number;
  angle: number;
  /** Height above the ground while it falls. Then: how far it has run over the ground. */
  y: number;
  out: number;
  /** Speed of the wind when it started to run, so that nothing jumps. */
  fade: number;
}
export class Air {
  readonly puffs: Puff[];
  constructor(count: number) {
    const golden = 2.399963;
    this.puffs = Array.from({ length: count }, (_, i) => ({ lane: Math.sqrt(0.06 + 0.92 * ((i * 0.7548776662) % 1)), angle: i * golden, y: HUB + WAIT + HIGH, out: 0, fade: 0 }));
    // Let one of them run its way, then spread all of them evenly over the time it took. So the stream never comes in waves.
    const way: P2[] = [];
    const probe = this.puffs[0];
    do {
      way.push([probe.y, probe.out]);
      this.move(probe, 0.02, HUB + WAIT, wind(MASS * G));
    } while (probe.y < HUB + WAIT + HIGH);
    this.puffs.forEach((p, i) => ([p.y, p.out] = way[Math.floor(((i * 0.5698402909) % 1) * way.length)]));
  }
  /** `hub` is the height of the rotor above the ground, `speed` of the air in the rotor. */
  step(dt: number, hub: number, speed: number): void {
    for (const p of this.puffs) this.move(p, dt, hub, speed);
  }
  private move(p: Puff, dt: number, hub: number, speed: number): void {
    const v = speed / SLOW;
    if (p.y > BEND || (dt < 0 && p.out <= 0)) p.y -= v * rush(hub - p.y) * dt;
    else p.out += v * rush(hub - BEND) * dt;
    if (p.y <= BEND) p.y = BEND;
    if (p.out < 0) p.out = 0;
    if (p.out > AWAY) [p.y, p.out] = [hub + HIGH, 0];
    else if (dt < 0 && p.y > hub + HIGH) [p.y, p.out] = [BEND, AWAY];
    else if (p.y > hub + HIGH + 0.5) p.y = hub + HIGH * ((p.angle * 0.37) % 1);
    p.fade = (p.y > BEND ? smooth(hub + HIGH, hub + HIGH * 0.6, p.y) : 1 - smooth(2.2, AWAY, p.out)) * smooth(0.6, 4, speed);
  }
  /** Distance from the middle, height, and how steeply it falls: 1 straight down, 0 along the ground. */
  static place(p: Puff, hub: number): { r: number; y: number; down: number } {
    const r = p.lane * RADIUS * 0.97 * narrow(hub - Math.max(p.y, BEND));
    if (p.y > BEND) return { r, y: p.y, down: 1 };
    // A quarter of a circle, then along the ground. What fell further inside runs closer to it.
    const bow = BEND - 0.12 - 0.5 * p.lane;
    const t = Math.min(1, p.out / ((bow * Math.PI) / 2));
    const a = (t * Math.PI) / 2;
    return { r: r + bow * (1 - Math.cos(a)) + Math.max(0, p.out - (bow * Math.PI) / 2), y: BEND - bow * Math.sin(a), down: Math.cos(a) };
  }
}

// --- the ride: the command "up!" ---------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { plate: 0.24, blade: 0.42, tip: 0.6, ground: 0.86 };
/** So far out on the blade the drop goes over into the air, as a share of the radius. */
export const LANE = 0.74;
const ease = (d: number): number => (d <= 0 ? 0 : d < 0.08 ? (d * d) / 0.16 : d - 0.04);
/** While the drop climbs through plate and blade, the rotor turns slowly, or nobody could follow. */
export const rideTurn = (s: number): number => -0.5 + 3.4 * (s - RIDE.plate) - 20 * ease(RIDE.plate - s) + 20 * ease(s - RIDE.tip);
/** One pull at the lever: everything up to the blade moves at once, then the lift grows and the helicopter rises. */
export function rideState(s: number): Heli {
  const h = new Heli();
  h.on = true;
  h.speed = 1;
  h.turn = rideTurn(s);
  h.pitch = HOVER * mix(0.35, 1.08, smooth(0.03, 0.5, s));
  h.y = 1.1 * smooth(0.55, 0.95, s);
  h.want = h.y;
  h.tail = twist(liftOf(h.pitch)) / TAIL.arm;
  return h;
}
