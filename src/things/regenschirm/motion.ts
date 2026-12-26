import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A long umbrella with eight ribs. Centimetres and seconds. The stick stands upright, heights count from the floor.
 * Along a rib: arc length from the crown. Its direction: 0 hangs straight down, 90 degrees looks outwards.
 */
export const RIBS = 8;
export const RIB = 60;
/** Here the strut holds the rib, and so long is the strut. */
export const JOINT = 25;
export const STRUT = 32;
/** Hinges sit so far from the middle of the stick: in the crown and in the slider. */
export const HINGE = { crown: 2.4, slider: 3.0 };
/** The cloth is sewn so wide that the tips can go out so far, and no further. */
export const RIM = 52.5;
export const CROWN = 90;
const half = Math.PI / RIBS;

// --- the frame ------------------------------------------------------------------------------------------------------------------------------------------------
/** From the crown along a rib that starts in direction `a` and bends by `k` for every centimetre: how far out, and how far down. */
export function along(a: number, k: number, u: number): P2 {
  if (Math.abs(k) < 1e-6) return [HINGE.crown + Math.sin(a) * u, Math.cos(a) * u];
  return [HINGE.crown + (Math.cos(a - k * u) - Math.cos(a)) / k, (Math.sin(a) - Math.sin(a - k * u)) / k];
}
/** Straight until the cloth is tight. Then the tips cannot go any further out, and the ribs have to bend. */
export function bend(a: number): number {
  if (along(a, 0, RIB)[0] <= RIM) return 0;
  let [low, high] = [0, 0.05];
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (along(a, mid, RIB)[0] > RIM) low = mid;
    else high = mid;
  }
  return high;
}
/** Where the slider has to be for this direction of the ribs: so far below the crown. */
export function sliderFor(a: number): number {
  const [x, y] = along(a, bend(a), JOINT);
  return y + Math.sqrt(STRUT ** 2 - (x - HINGE.slider) ** 2);
}
const [A0, A1] = [0.012, (82 * Math.PI) / 180];
const TABLE = Array.from({ length: 241 }, (_, i) => {
  const a = mix(A0, A1, i / 240);
  return { a, k: bend(a), d: sliderFor(a) };
});
/** Slider below the crown when the umbrella is shut, and when it is open. */
export const SHUT = TABLE[0].d;
export const OPEN = TABLE[240].d;
/** From here on the cloth is tight. */
export const TIGHT = TABLE.find((t) => t.k > 0)!.d;
export function frameAt(d: number): { a: number; k: number } {
  let [low, high] = [0, 240];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (TABLE[mid].d > d) low = mid;
    else high = mid;
  }
  const t = clamp((TABLE[low].d - d) / (TABLE[low].d - TABLE[high].d));
  return { a: mix(TABLE[low].a, TABLE[high].a, t), k: mix(TABLE[low].k, TABLE[high].k, t) };
}
export const share = (d: number): number => clamp((SHUT - d) / (SHUT - OPEN));

// --- turned inside out ------------------------------------------------------------------------------------------------------------------------------------------------
/**
 * The strut holds the rib at the joint. The outer part can bend: `m` is how much its direction changes up to the tip, `s` a swing on the way there.
 * The tip still cannot go beyond the edge of the cloth. All shapes that just reach it lie on a ring, with the good umbrella on one side
 * and the one turned inside out on the other.
 */
const OUTER = RIB - JOINT;
const STEPS = 24;
const reachOf = (a: number, m: number, s: number): number => {
  let sum = 0;
  for (let i = 0; i < STEPS; i++) {
    const t = (i + 0.5) / STEPS;
    sum += Math.sin(a + m * t + s * Math.sin(Math.PI * t));
  }
  return (sum / STEPS) * OUTER;
};
const { a: rootOpen, k: bentOpen } = TABLE[240];
const jointOpen = rootOpen - bentOpen * JOINT;
const ROOM = RIM - along(rootOpen, bentOpen, JOINT)[0];
const MIDDLE: P2 = [(Math.PI / 2 - jointOpen) * 1.7, (Math.PI / 2 - jointOpen) * 0.35];
const START = Math.atan2((0 - MIDDLE[1]) / 0.6, -bentOpen * OUTER - MIDDLE[0]);
const END = -0.35;
export const RING = Array.from({ length: 121 }, (_, i): { m: number; s: number; bent: number; high: number } => {
  // Over the top: the middle of the rib bulges up first, then the tip follows.
  const w = mix(START < 0 ? START + 2 * Math.PI : START, END, i / 120);
  const at = (r: number): P2 => [MIDDLE[0] + r * Math.cos(w), MIDDLE[1] + 0.6 * r * Math.sin(w)];
  let [low, high] = [0, 3.4];
  for (let j = 0; j < 40; j++) {
    const mid = (low + high) / 2;
    if (reachOf(jointOpen, ...at(mid)) > ROOM) low = mid;
    else high = mid;
  }
  const [m, s] = at(high);
  let [up, sum] = [0, 0];
  for (let j = 0; j < STEPS; j++) {
    const t = (j + 0.5) / STEPS;
    up -= (Math.cos(jointOpen + m * t + s * Math.sin(Math.PI * t)) * OUTER) / STEPS;
    sum += up / STEPS;
  }
  return { m, s, bent: m * m + (Math.PI * s) ** 2 / 2, high: sum };
});
/** Shape number `w` of the ring, 0 to 1. */
export function ringAt(w: number): { m: number; s: number; bent: number; high: number } {
  const x = clamp(w) * 120;
  const i = Math.min(119, Math.floor(x));
  const [p, q, t] = [RING[i], RING[i + 1], x - i];
  return { m: mix(p.m, q.m, t), s: mix(p.s, q.s, t), bent: mix(p.bent, q.bent, t), high: mix(p.high, q.high, t) };
}
const HARDEST = Math.max(...RING.map((r) => r.bent));
/** Where the inside out umbrella rests: the least bent shape on the far side. */
export const OVER = RING.reduce((best, r, i) => (i > 60 && r.bent < RING[best].bent ? i : best), 120) / 120;

export const POINTS = 25;
/** The rib as points [out, height above the crown (negative)]. `w`: how far it has turned over. */
export function ribAt(d: number, w: number): P2[] {
  const { a, k } = frameAt(d);
  // Loose cloth holds nothing in place: the ribs are straight again.
  const hold = 1 - smooth(TIGHT, TIGHT + 5, d);
  if (w <= 0 || hold === 0) return Array.from({ length: POINTS }, (_, i) => along(a, k, (i / (POINTS - 1)) * RIB)).map(([x, y]) => [x, -y]);
  const joint = a - k * JOINT;
  const { m, s } = ringAt(w);
  // Between open and loose the bend of the turned rib shrinks along with that of the good one.
  const good = -k * OUTER;
  const tight = clamp(k / bentOpen);
  const [m1, s1] = [mix(good, m, Math.sqrt(tight) * hold), s * Math.sqrt(tight) * hold];
  const inner = Math.round((JOINT / RIB) * (POINTS - 1));
  const points: P2[] = Array.from({ length: inner + 1 }, (_, i) => along(a, k, (i / inner) * JOINT)).map(([x, y]) => [x, -y]);
  const more = POINTS - 1 - inner;
  let [x, y] = points[inner];
  for (let i = 0; i < more; i++) {
    for (let j = 0; j < 4; j++) {
      const t = (i + (j + 0.5) / 4) / more;
      const f = joint + m1 * t + s1 * Math.sin(Math.PI * t);
      x += (Math.sin(f) * OUTER) / more / 4;
      y -= (Math.cos(f) * OUTER) / more / 4;
    }
    points.push([x, y]);
  }
  return points;
}

// --- the cloth ----------------------------------------------------------------------------------------------------------------------------------------------------------
/** Width of a cloth panel at every point of a rib: cut so that it is just tight on the open umbrella. */
export const WIDE = ribAt(OPEN, 0).map(([x]) => 2 * x * Math.sin(half));
/** So deep the spare cloth between two ribs hangs, when they are `gap` apart. */
export const fold = (wide: number, gap: number): number => 0.5 * Math.sqrt(Math.max(0, wide ** 2 - gap ** 2));

// --- spring, hand and wind ------------------------------------------------------------------------------------------------------------------------------------------------------
/** The spring in the stick pulls the slider up, newtons. Pulled long when the umbrella is shut. */
export const pull = (d: number): number => 14 + 0.9 * (d - OPEN);
/** The cloth pulls it back: the ribs want to be straight. */
export const push = (d: number): number => (d > TIGHT ? 0 : 13 * (frameAt(d).k / bentOpen) ** 1.5);
/** Shown so much slower. */
export const SLOW = 3;
const MASS = 0.012; // slider and what moves along, in kg divided by 100 because of the centimetres
const DRAG = 0.00006;
export const HAND = 34;
/** Wind that just turns one rib over, as a share of the strongest gust. */
export const ENOUGH = 0.6;

export class Umbrella {
  on = false;
  /** Slider below the crown and its speed, upwards positive. */
  d = OPEN;
  v = 0;
  /** What the hand wants: 0 shut, 1 open. */
  wish = 1;
  /** The button has been pressed: the spring works alone. */
  sprung = false;
  button = 0;
  without = false;
  /** Strength of the wind from below now, 0 to 1, and since when it blows. */
  wind = 0;
  blown = 0;
  /** Each rib: how far it is turned over, and how fast. */
  readonly over = Array.from({ length: RIBS }, () => ({ w: 0, v: 0 }));
  /** On the way to closing it once and opening it again. */
  private rescue: 'close' | 'open' | null = null;

  get shut(): boolean {
    return this.d > SHUT - 0.05;
  }
  get open(): number {
    return share(this.d);
  }
  get turned(): number {
    return this.over.reduce((n, r) => n + (r.w > 0.3 ? 1 : 0), 0);
  }
  get aim(): number {
    return mix(SHUT, OPEN, this.wish);
  }
  get calm(): boolean {
    return !this.on && !this.sprung && this.d === this.aim && this.button === 0 && this.wind === 0 && this.over.every((r) => r.v === 0) && !this.rescue;
  }
  press(): void {
    this.button = 1;
    this.wish = 1;
    this.rescue = null;
    if (this.d > OPEN + 0.5) this.sprung = true;
  }
  grab(value: number): void {
    this.sprung = false;
    this.v = 0;
    this.rescue = null;
    this.wish = clamp(value);
  }
  /** The wind has gone, but an umbrella does not turn back by itself: it has to be closed and opened once. */
  storm(on: boolean): void {
    this.without = on;
    this.blown = 0;
    if (on) this.wish = 1;
    else if (this.turned) this.rescue = 'close';
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.006));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  private tick(dt: number): void {
    this.button = Math.max(0, this.button - dt * 2.4);
    if (this.rescue === 'close') {
      this.wish = 0.4;
      if (this.d === this.aim) [this.rescue, this.wish] = ['open', 1];
    } else if (this.rescue && this.d === OPEN) this.rescue = null;
    if (this.sprung) {
      const t = dt / SLOW;
      const force = pull(this.d) - push(this.d) - DRAG * 100 * this.v * Math.abs(this.v) * (0.2 + this.open);
      this.v += (force / MASS) * t;
      this.d -= this.v * t;
      if (this.d <= OPEN) [this.d, this.v, this.sprung] = [OPEN, 0, false];
    } else {
      const go = HAND * dt;
      const to = this.aim;
      this.d = Math.abs(to - this.d) <= go ? to : this.d + Math.sign(to - this.d) * go;
    }
    // Gusts, with a pause in between.
    this.blown = this.without ? this.blown + dt : 0;
    const gust = this.without ? smooth(1.2, 2.2, this.blown) * (0.82 + 0.18 * Math.sin(this.blown * 1.9)) : 0;
    this.wind += clamp(gust - this.wind, -dt * 1.2, dt * 1.2);
    this.over.forEach((r, i) => this.flap(r, i, dt));
  }
  /** One rib: the bend holds it, the wind lifts it. */
  private flap(r: { w: number; v: number }, i: number, dt: number): void {
    if (this.d > TIGHT + 3) {
      r.w = r.v = 0;
      return;
    }
    if (r.w === 0 && r.v === 0 && this.wind === 0) return;
    // The wind comes from the right and reaches the ribs on that side first.
    const from = 0.5 - 0.5 * Math.cos((i / RIBS) * 2 * Math.PI);
    const gust = clamp(this.wind * (0.86 + 0.14 * from));
    const e = 1e-3;
    const w = clamp(r.w, e, 1 - e);
    const [p, q] = [ringAt(w - e), ringAt(w + e)];
    const stiff = clamp(frameAt(this.d).k / bentOpen);
    const hold = ((q.bent - p.bent) / (2 * e) / HARDEST) * stiff;
    const lift = (gust * LIFT * (q.high - p.high)) / (2 * e);
    r.v += (9 * (lift - hold) - 5 * r.v) * dt;
    r.w += r.v * dt;
    if (r.w <= 0 || r.w >= 1) [r.w, r.v] = [clamp(r.w), 0];
    if (this.wind === 0 && Math.abs(r.v) < 0.002 && Math.abs(lift - hold) < 0.02) r.v = 0;
  }
}
/** Strength of the wind, set so that `ENOUGH` of the strongest gust gets a rib over the hardest place. */
const LIFT = (() => {
  let most = 0;
  for (let i = 1; i < 120; i++) {
    const hold = (RING[i + 1].bent - RING[i - 1].bent) / HARDEST;
    const lift = RING[i + 1].high - RING[i - 1].high;
    if (hold > 0 && lift > 0) most = Math.max(most, hold / lift);
  }
  return most / ENOUGH;
})();

// --- the rain ----------------------------------------------------------------------------------------------------------------------------------------------------------------
/** Real drops fall with six or seven metres a second. Shown four times slower. */
export const FALL = 165;
/** The teddy sits here: under the roof, close to the stick. */
export const BEAR = { x: -20, z: -13, r: 7.5, high: 21 };
const FIELD = { x: 78, z: 62, top: 150 };
type Ribs = P2[][];
export const ribs = (u: Umbrella): Ribs => u.over.map(({ w }) => ribAt(u.d, w));

/** Direction of a rib as [x, z]. The first points to the left, the last three stand on the near side. */
export const ray = (i: number): P2 => [Math.cos(2 * half * i), Math.sin(2 * half * i)];
/** Between two ribs the cloth runs straight, so the roof is a little narrower there. */
const waist = (angle: number): number => Math.cos(half) / Math.cos((((angle % (2 * half)) + 2 * half) % (2 * half)) - half);
/** Height of one rib above the crown at a distance from the stick, and the arc length there. */
function heightOn(rib: P2[], r: number): P2 | null {
  for (let i = 1; i < rib.length; i++) if (rib[i][0] >= r) {
    const t = clamp((r - rib[i - 1][0]) / (rib[i][0] - rib[i - 1][0] || 1));
    return [mix(rib[i - 1][1], rib[i][1], t), ((i - 1 + t) / (rib.length - 1)) * RIB];
  }
  return null;
}
const pointOn = (rib: P2[], u: number): P2 => {
  const x = clamp(u / RIB) * (rib.length - 1);
  const i = Math.min(rib.length - 2, Math.floor(x));
  return [mix(rib[i][0], rib[i + 1][0], x - i), mix(rib[i][1], rib[i + 1][1], x - i)];
};
const between = (angle: number): [number, number, number] => {
  const a = (((angle / (2 * half)) % RIBS) + RIBS) % RIBS;
  const i = Math.floor(a) % RIBS;
  return [i, (i + 1) % RIBS, a - Math.floor(a)];
};
/** The roof above a place on the floor: its height, and how far from the crown along a rib. Null: open sky. */
export function roofAt(all: Ribs, x: number, z: number): P2 | null {
  const angle = Math.atan2(z, x);
  const r = Math.hypot(x, z) / waist(angle);
  const [i, j, t] = between(angle);
  const [a, b] = [heightOn(all[i], r), heightOn(all[j], r)];
  return a && b && [CROWN + mix(a[0], b[0], t), mix(a[1], b[1], t)];
}
/** And the other way round: the place for a length along the ribs in this direction. */
export function onRoof(all: Ribs, angle: number, u: number): [number, number, number] {
  const [i, j, t] = between(angle);
  const [a, b] = [pointOn(all[i], u), pointOn(all[j], u)];
  const r = mix(a[0], b[0], t) * waist(angle);
  return [Math.cos(angle) * r, CROWN + mix(a[1], b[1], t), Math.sin(angle) * r];
}

export interface Drop {
  state: 'falls' | 'runs';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** While it runs over the roof. */
  angle: number;
  u: number;
  v: number;
  age: number;
}
export class Rain {
  readonly drops: Drop[];
  readonly splashes: { x: number; y: number; z: number; age: number }[];
  /** How wet the teddy is, 0 to 1. */
  wet = 0;
  /** Drops that hit the teddy, and drops that landed. */
  hits = 0;
  /** 1 while it rains. */
  strength = 0;
  private next = 0;
  private seed = 11;

  constructor(count: number) {
    this.drops = Array.from({ length: count }, () => this.above({ state: 'falls', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, angle: 0, u: 0, v: 0, age: 0 }, 0));
    this.splashes = Array.from({ length: 70 }, () => ({ x: 0, y: -10, z: 0, age: 9 }));
  }
  private any(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
  private above(d: Drop, wind: number): Drop {
    // In the wind they come slanting, so they have to start further back.
    return Object.assign(d, { state: 'falls', x: (this.any() * 2 - 1) * FIELD.x - wind * 60, y: FIELD.top + this.any() * 12, z: (this.any() * 2 - 1) * FIELD.z, vx: 0, vy: -FALL, vz: 0, age: 0 });
  }
  private splash(x: number, y: number, z: number): void {
    Object.assign(this.splashes[this.next], { x, y, z, age: 0 });
    this.next = (this.next + 1) % this.splashes.length;
  }
  get calm(): boolean {
    return this.strength === 0 && this.wet === 0 && this.splashes.every((s) => s.age > 1);
  }

  step(dt: number, on: boolean, all: Ribs, wind: number): void {
    // The first drops come from the very top, so none of them starts under the roof.
    if (on && this.strength === 0) for (const d of this.drops) this.above(d, wind).y += this.any() * FIELD.top;
    this.strength = clamp(this.strength + (on ? dt * 1.5 : -dt * 1.5));
    this.wet = Math.max(0, this.wet - dt * (on ? 0.02 : 0.16));
    for (const s of this.splashes) if (s.age < 2) s.age += dt * 3.2;
    if (this.strength === 0) return;
    for (const d of this.drops) {
      if (d.state === 'runs') {
        this.run(d, dt, all, wind);
        continue;
      }
      const slant = wind * 0.85 * FALL;
      d.vx += (slant - d.vx) * Math.min(1, dt * 6);
      d.vz -= d.vz * Math.min(1, dt * 3);
      d.vy = Math.max(-FALL, d.vy - 700 * dt);
      const old = roofAt(all, d.x, d.z);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const roof = roofAt(all, d.x, d.z);
      // Above the cloth before and below it now: caught, however far a slow device lets it fall in one step.
      // Where there was open sky before, only a drop close to the cloth counts, or one blown in under the roof would jump up to it.
      const caught = roof && d.y <= roof[0] && (old && d.y - d.vy * dt >= old[0] ? true : d.y > roof[0] - 4);
      if (roof && caught && d.vy < 0) {
        Object.assign(d, { state: 'runs', angle: Math.atan2(d.z, d.x), u: roof[1], v: 6, age: 0 });
        this.splash(d.x, roof[0], d.z);
      } else if (Math.hypot(d.x - BEAR.x, d.z - BEAR.z) < BEAR.r && d.y < BEAR.high) {
        this.wet = Math.min(1, this.wet + 0.09);
        this.hits++;
        this.splash(d.x, d.y, d.z);
        this.above(d, wind);
      } else if (d.y <= 0) {
        this.splash(d.x, 0, d.z);
        this.above(d, wind);
      }
    }
  }
  /** Down the slope of the roof, wherever that leads. */
  private run(d: Drop, dt: number, all: Ribs, wind: number): void {
    const [, y0] = onRoof(all, d.angle, d.u - 0.5);
    const [, y1] = onRoof(all, d.angle, d.u + 0.5);
    d.v += (260 * (y0 - y1) - 3 * d.v) * dt;
    d.u += d.v * dt;
    d.age += dt;
    if (d.u < 1) [d.u, d.v] = [1, 0];
    const [x, y, z] = onRoof(all, d.angle, Math.min(RIB, d.u));
    if (d.u >= RIB) {
      Object.assign(d, { state: 'falls', x: x + Math.cos(d.angle) * 1.2, y: y - 1, z: z + Math.sin(d.angle) * 1.2, vx: Math.cos(d.angle) * d.v * 0.8, vy: -20, vz: Math.sin(d.angle) * d.v * 0.8 });
      return;
    }
    Object.assign(d, { x, y, z });
    // Inside a roof that is turned over it stays lying for a while.
    if (d.age > 3) this.above(d, wind);
  }
}

// --- the ride: one push at the button --------------------------------------------------------------------------------------------------------------------------------------------
/** This rib shows the way: it stands to the left, on the near side. */
export const GUIDE = 7;
export const RIDE = { hook: 0.12, slider: 0.34, strut: 0.56, rib: 0.74 };
/** Where the slider is at this point of the ride. */
export const rideSlider = (s: number): number => mix(SHUT, OPEN, smooth(0.16, 0.82, s));
