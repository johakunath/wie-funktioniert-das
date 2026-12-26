import { clamp } from '../../engine/opening';

/** Centimetres and seconds. The beam runs in the x-y plane, the glass lies at y = 0. */
export const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;

// --- the stripes: EAN-13, as on every packet ---------------------------------------------------------------------------------------------------
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((c) => c.replace(/[01]/g, (b) => (b === '1' ? '0' : '1')));
const G = R.map((c) => [...c].reverse().join(''));
/** The first digit has no stripes of its own, it hides in the way the next six are written. */
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export const MODULES = 95;
/** Width of the thinnest stripe: 0.33 mm, printed at twice the size. */
export const MODULE = 0.066;
export const WIDE = MODULES * MODULE;
/** White paper left and right of the stripes, in modules. */
export const QUIET = 10;

export function checkDigit(twelve: string): number {
  const sum = [...twelve].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

/** 95 fields, 1 is black. */
export function stripes(number: string): string {
  const [first, ...rest] = [...number].map(Number);
  const left = rest.slice(0, 6).map((d, i) => (FIRST[first][i] === 'L' ? L : G)[d]);
  const right = rest.slice(6).map((d) => R[d]);
  return `101${left.join('')}01010${right.join('')}101`;
}

/** Widths of the stripes and gaps in turn, black first, to the number. Null if it is not a good one. */
export function decode(widths: number[]): string | null {
  if (widths.length !== 59) return null;
  const read = (w: number[]): string | null => {
    // The packet moves while the light runs over it, so no width is exact: take the digit that fits best.
    const digit = (from: number, codes: string[]): { d: number; off: number } => {
      const four = w.slice(from, from + 4);
      const all = four.reduce((a, b) => a + b, 0);
      const offs = codes.map((c) => c.match(/1+|0+/g)!.reduce((sum, r, i) => sum + (r.length - (four[i] / all) * 7) ** 2, 0));
      const off = Math.min(...offs);
      return { d: off < 0.6 ? offs.indexOf(off) : -1, off };
    };
    const [left, written] = [[] as number[], [] as string[]];
    for (let i = 0; i < 6; i++) {
      const [l, g] = [digit(3 + i * 4, L), digit(3 + i * 4, G)];
      const best = l.off < g.off ? l : g;
      if (best.d < 0) return null;
      left.push(best.d);
      written.push(best === l ? 'L' : 'G');
    }
    const right = Array.from({ length: 6 }, (_, i) => digit(32 + i * 4, R).d);
    const first = FIRST.indexOf(written.join(''));
    if (first < 0 || right.includes(-1)) return null;
    const number = [first, ...left, ...right].join('');
    return checkDigit(number.slice(0, 12)) === Number(number[12]) ? number : null;
  };
  // The beam may run over it from either side.
  return read(widths) ?? read([...widths].reverse());
}

// --- what lies on the counter --------------------------------------------------------------------------------------------------------------------
const ware = (name: string, twelve: string, price: number, long: number): { name: string; number: string; price: number; long: number; code: string } => {
  const number = twelve + checkDigit(twelve);
  return { name, number, price, long, code: stripes(number) };
};
/** Numbers that begin with 2 belong to no product, shops may use them as they like. Prices in cents. */
export const WARES = [ware('saft', '241370586192', 149, 16), ware('nudeln', '273051948260', 89, 18), ware('kekse', '208417639507', 219, 13)];
/** Breadth and depth of the packets. */
export const PACK = { wide: 9.5, deep: 6.5 };

// --- light -----------------------------------------------------------------------------------------------------------------------------------------
/** How much of the red light comes back. */
export const BACK = { paper: 0.9, black: 0.06, orange: 0.84, box: 0.5 };
/** Width of the light spot. */
export const SPOT = 0.03;
/** Below this difference between light and dark the reader sees no stripes at all. */
export const CONTRAST = 0.35;

/** Light that comes back from the packet, `u` to the left of its middle (+x). */
export function shade(code: string, u: number, ink: number): number {
  if (Math.abs(u) > PACK.wide / 2) return 0;
  const at = WIDE / 2 - u;
  if (at < -QUIET * MODULE || at > WIDE + QUIET * MODULE) return BACK.box;
  const dark = code[Math.floor(at / MODULE)] === '1';
  return dark ? ink : BACK.paper;
}
export function light(code: string, u: number, ink: number): number {
  let sum = 0;
  for (let i = 0; i < 5; i++) sum += shade(code, u + ((i - 2) / 4) * SPOT, ink);
  return sum / 5;
}

// --- the mirror wheel -------------------------------------------------------------------------------------------------------------------------------
export const FACETS = 8;
/** Middle of the wheel to the middle of a mirror. */
export const APOTHEM = 2.6;
const HALF = APOTHEM * Math.tan(Math.PI / FACETS);
/** The laser shines along +x at this height. */
export const LASER = { x: -10.2, y: -12.5 };
export const WHEEL = { x: APOTHEM * Math.SQRT1_2, y: LASER.y - APOTHEM * Math.SQRT1_2 };
/** Where the beam meets the stripes. */
export const HIGH = 3.3;
/** Half of the opening in the counter. */
export const WINDOW = 8;

export interface Beam {
  /** Which mirror is hit. */
  facet: number;
  /** Where on the mirror. */
  x: number;
  /** Direction after the mirror. */
  dx: number;
  dy: number;
  /** Where the beam passes the height of the stripes, and whether it gets out through the glass. */
  spot: number;
  out: boolean;
}

/** The way of the beam when the wheel stands at `turn`: mirror law, nothing else. */
export function beamAt(turn: number): Beam {
  for (let k = 0; k < FACETS; k++) {
    const a = turn + (k * TAU) / FACETS;
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    if (nx > -0.05) continue;
    const x = WHEEL.x + (APOTHEM - (LASER.y - WHEEL.y) * ny) / nx;
    const along = -(x - WHEEL.x) * ny + (LASER.y - WHEEL.y) * nx;
    if (Math.abs(along) > HALF + 1e-9) continue;
    const [dx, dy] = [1 - 2 * nx * nx, -2 * nx * ny];
    const reach = (y: number): number => x + ((y - LASER.y) * dx) / Math.max(dy, 1e-6);
    const out = dy > 0.2 && Math.abs(reach(0)) < WINDOW;
    return { facet: k, x, dx, dy, spot: dy > 0.2 ? reach(HIGH) : Math.sign(dx) * 99, out };
  }
  throw new Error('no mirror in the way');
}

// --- the reader ---------------------------------------------------------------------------------------------------------------------------------------
export const SIDE = 10;
const BIN = 0.005;
export const BINS = Math.round((2 * SIDE) / BIN);
/** One mirror after the other, much slower than in reality. */
export const PACE = (TAU / FACETS) / 1.1;
export const BEEP = { hz: 2700, long: 0.13 };
/** How far the packet can be pushed. */
export const TRAVEL = 12;
export const MIDDLE = 0.5;

/** Finds the stripes in one sweep over the packet. */
export function readSweep(values: Float32Array, seen: Uint8Array): string | null {
  let [low, high] = [1, 0];
  for (let i = 0; i < values.length; i++) if (seen[i] && values[i] > 0) [low, high] = [Math.min(low, values[i]), Math.max(high, values[i])];
  if (high - low < CONTRAST) return null;
  const edge = (low + high) / 2;
  const runs: { dark: boolean; long: number }[] = [];
  for (let i = 0; i < values.length; i++) {
    const dark = !seen[i] || values[i] < edge;
    const last = runs[runs.length - 1];
    if (last?.dark === dark) last.long++;
    else runs.push({ dark, long: 1 });
  }
  for (let i = 1; i + 59 < runs.length; i++) {
    if (!runs[i].dark) continue;
    const widths = runs.slice(i, i + 59).map((r) => r.long);
    const field = widths.reduce((a, b) => a + b, 0) / MODULES;
    if (runs[i - 1].long < 6 * field || runs[i + 59].long < 6 * field) continue;
    const number = decode(widths);
    if (number) return number;
  }
  return null;
}

export class Till {
  /** Angle of the mirror wheel. */
  turn = 135 * DEG - 20 * DEG;
  motor = false;
  /** The hand on the wheel: the angle it wants, or null. */
  hand: number | null = null;
  /** Where the packet is: 0 on the right, 1 on the left. */
  slide = 0.06;
  goal = 0.06;
  ware = 0;
  /** The packet that is being put back, and how far the change has come, 0 to 1. */
  last = 0;
  change = 1;
  orange = false;
  readonly curve = new Float32Array(BINS);
  private readonly seen = new Uint8Array(BINS);
  beam = beamAt(this.turn);
  /** The number on the screen. */
  number: string | null = null;
  /** Sweeps that found no number although there was a packet. */
  misses = 0;
  /** This packet has been counted. It counts again only after it was gone for two sweeps. */
  private done = false;
  private lost = 0;
  beeps = 0;
  beep = 0;

  get place(): number {
    return (this.slide - MIDDLE) * 2 * TRAVEL;
  }
  get ink(): number {
    return this.orange ? BACK.orange : BACK.black;
  }
  /** Light that comes back from the spot now. */
  get back(): number {
    return this.beam.out && this.lit ? light(WARES[this.ware].code, this.beam.spot - this.place, this.ink) : 0;
  }
  get lit(): boolean {
    return (this.motor || this.hand !== null) && this.change === 1;
  }
  get price(): number | null {
    return WARES.find((w) => w.number === this.number)?.price ?? null;
  }
  get calm(): boolean {
    return !this.motor && this.hand === null && this.slide === this.goal && this.change === 1 && this.beep === 0;
  }

  next(): void {
    if (this.change < 1) return;
    this.last = this.ware;
    this.ware = (this.ware + 1) % WARES.length;
    this.change = 0;
    this.goal = 0.06;
    this.clear();
  }
  clear(): void {
    this.number = null;
    this.done = false;
    this.curve.fill(0);
    this.seen.fill(0);
  }

  step(dt: number): void {
    this.beep = Math.max(0, this.beep - dt);
    if (this.change < 1) this.change = Math.min(1, this.change + dt / 1.3);
    const want = this.hand !== null ? this.hand : this.motor ? this.turn + PACE * dt : this.turn;
    const n = Math.max(1, Math.ceil(Math.abs(want - this.turn) / (0.15 * DEG)));
    const [from, slide] = [this.turn, this.slide];
    // As fast as a hand pushes.
    const most = dt * 1.6;
    const to = slide + clamp(this.goal - slide, -most, most);
    for (let i = 1; i <= n; i++) {
      const before = this.place;
      this.slide = i === n ? to : slide + ((to - slide) * i) / n;
      this.sweep(before, from + ((want - from) * i) / n);
    }
  }

  private sweep(before: number, turn: number): void {
    const was = this.beam;
    const is = beamAt(turn);
    this.turn = turn;
    this.beam = is;
    if (!this.lit) return;
    if (is.facet !== was.facet) {
      if (was.out) this.judge();
      this.seen.fill(0);
      return;
    }
    if (is.out || was.out) {
      const { code } = WARES[this.ware];
      const [a, b] = [was.spot, is.spot].map((x) => clamp(x, -SIDE + BIN, SIDE - BIN)).sort((p, q) => p - q);
      if (b > a)
        for (let i = Math.floor((a + SIDE) / BIN); i <= Math.floor((b + SIDE) / BIN); i++) {
          const x = (i + 0.5) * BIN - SIDE;
          // Light and packet move at the same time.
          const u = clamp((x - was.spot) / (is.spot - was.spot || 1));
          this.curve[i] = light(code, x - before - (this.place - before) * u, this.ink);
          this.seen[i] = 1;
        }
    }
    if (was.out && !is.out) this.judge();
  }

  private judge(): void {
    const number = readSweep(this.curve, this.seen);
    if (this.done) {
      this.lost = number ? 0 : this.lost + 1;
      if (this.lost >= 2) this.done = false;
      return;
    }
    if (!number) {
      if (Math.abs(this.place) < 3) this.misses++;
      return;
    }
    this.number = number;
    this.done = true;
    this.lost = 0;
    this.beeps++;
    this.beep = BEEP.long;
  }
}
