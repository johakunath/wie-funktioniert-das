import type { P2, P3 } from '../../engine/kit';
import { clamp, smooth } from '../../engine/opening';

/**
 * Gumball machine. One unit is one centimetre. The wheel with the pockets lies flat, its axis is y.
 * The handle turns about z, its shaft drives the wheel with a small gear: one turn, one pocket.
 */
export const BALL = 0.75;
export const COUNT = 78;
export const GLOBE = { y: 14.9, r: 5.2 };
/** Fixed plate with the outlet, and the upper side of the wheel. Between them there is room for one ball. */
export const PLATE = 10;
export const FLOOR = PLATE + 2 * BALL;
export const POCKETS = 6;
export const RING = 2.75; // middles of the pockets
export const POCKET = 1.02;
export const OUTLET: P2 = [-RING, 0];
export const COLLAR = 4.6;
/** A knob in the middle of the wheel, and the little roof over the outlet. Both are balls to those that roll against them. */
export const KNOB = { y: FLOOR - 0.35, r: 1.2 };
export const ROOF = { y: FLOOR - 0.35, r: 1.36 };

// --- coin and handle ----------------------------------------------------------------------------------------------------------------------------
export type Coin = 'none' | 'good' | 'small';
export const COIN = { good: 1.15, small: 0.8 };
/** Disc that carries the coin: radius, half the width of its gap, middle of the round floor of the gap. */
export const CARRIER = 2.9;
export const GAP = 1.2;
export const SEAT = CARRIER - COIN.good - 0.02;
/** The dog: a finger that slides on the rim, `at` degrees behind the top in the direction of turning. */
export const DOG = { at: 42, r: 0.3, deep: 0.85 };
const RAD = Math.PI / 180;
const CORNER: P2 = [GAP, Math.sqrt(CARRIER ** 2 - GAP ** 2)];
/** How far the dog sinks into the gap when the handle stands at `deg`. It rests on the rim, on the edges of the gap or on the coin. */
export function sink(deg: number, coin: Coin): number {
  // Direction of the dog in the frame of the disc, x in the direction of turning.
  const a = (DOG.at - deg) * RAD;
  const u: P2 = [Math.sin(a), Math.cos(a)];
  const reach = (c: P2, r: number): number => {
    const along = u[0] * c[0] + u[1] * c[1];
    const rest = (DOG.r + r) ** 2 - (c[0] ** 2 + c[1] ** 2) + along ** 2;
    return rest < 0 ? 0 : along + Math.sqrt(rest);
  };
  const lip = Math.asin(GAP / CARRIER);
  const turned = Math.atan2(Math.sin(a), Math.cos(a));
  if (Math.abs(turned) >= lip) return 0;
  const heights = [CARRIER + DOG.r - DOG.deep, reach(CORNER, 0), reach([-CORNER[0], CORNER[1]], 0)];
  if (coin !== 'none') heights.push(reach([0, SEAT - GAP + COIN[coin] + (coin === 'good' ? 0.03 : 0)], COIN[coin]));
  return Math.max(0, CARRIER + DOG.r - Math.max(...heights));
}
/** Sunk deeper than this it hooks behind the edge. */
export const HOOKED = 0.3;
/** Here the handle stops when the dog has dropped in: the rear wall of the gap has come up to it. */
export const STOP = ((): number => {
  const low = CARRIER + DOG.r - DOG.deep;
  // Place of the dog along the gap: low * sin(DOG.at - deg) = -(GAP - DOG.r)
  return DOG.at + Math.asin((GAP - DOG.r) / low) / RAD;
})();
/** With this coin in the gap: does the dog hook somewhere on the way? */
export const locked = (coin: Coin): boolean => {
  for (let d = 0; d < 90; d += 1) if (sink(d, coin) > HOOKED) return true;
  return false;
};
/** From here on a ratchet keeps the handle from going back, tooth by tooth. The coin falls out at the bottom. */
export const RATCHET = { from: STOP + 6, teeth: 18 };
export const DROP = 172;
export const CLICK = 360 / RATCHET.teeth;

export interface Handle {
  /** Full turns so far, and the angle in degrees, 0 to 360. */
  turns: number;
  deg: number;
  coin: Coin;
  /** Coins in the box, and how far the last one has fallen (0 to 1). */
  box: number;
  falling: number;
  /** The coin on its way into the gap, 0 to 1. A small one is taken out again: 2 is gone. */
  put: number;
  clicks: number;
}
export const handle = (): Handle => ({ turns: 0, deg: 0, coin: 'none', box: 2, falling: 1, put: 0, clicks: 0 });
/** `hand` in turns, null when nobody holds it. */
export function turn(from: Handle, hand: number | null, dt: number): Handle {
  const h = { ...from };
  if (h.falling < 1) h.falling = Math.min(1, h.falling + dt / 0.9);
  if (h.coin !== 'none' && h.put < 1) h.put = Math.min(1, h.put + dt / 0.45);
  const ready = h.coin === 'none' || h.put >= 1;
  const teeth = (deg: number): number => (deg < RATCHET.from ? 0 : 1 + Math.floor((deg - RATCHET.from) / CLICK));
  const back = h.deg < RATCHET.from ? 0 : RATCHET.from + (teeth(h.deg) - 1) * CLICK;
  let want = hand === null ? (h.deg < RATCHET.from ? 0 : h.deg) : (hand - h.turns) * 360;
  if (!ready) want = Math.min(want, 0);
  if (h.deg < 90 && locked(h.coin)) want = Math.min(want, STOP);
  want = Math.max(want, back);
  const go = clamp(want - h.deg, -540 * dt, 430 * dt);
  const before = h.deg;
  h.deg += go;
  h.clicks += Math.max(0, teeth(h.deg) - teeth(before));
  if (h.coin === 'good' && before < DROP && h.deg >= DROP) Object.assign(h, { coin: 'none', falling: 0, box: h.box + 1, put: 0 });
  // Nobody holds the handle and it is back at the top: the hand takes the small coin out again.
  if (h.coin === 'small' && hand === null && h.put >= 1 && h.deg < 0.5) {
    h.put += dt / 0.8;
    if (h.put >= 2) Object.assign(h, { coin: 'none', put: 0 });
  }
  if (h.deg >= 360) Object.assign(h, { deg: h.deg - 360, turns: h.turns + 1 });
  return h;
}
export const GEARS = { wheel: 60, pinion: 10 };
/** Rotation of the wheel about y. */
export const wheelTurn = (h: Handle): number => (((h.turns + h.deg / 360) * GEARS.pinion) / GEARS.wheel) * 2 * Math.PI;

// --- chute: a way with a slope -------------------------------------------------------------------------------------------------------------------------
export const CHUTE: P3[] = [[-RING, PLATE - 0.1, 0], [-RING, 8.6, -0.05], [-2.7, 7.3, -0.6], [-2.2, 6.1, -1.9], [-1.3, 5.1, -3.5], [-0.4, 4.35, -5], [0, 3.9, -6.1]];
const bends = CHUTE.slice(1).map((p, i) => Math.hypot(p[0] - CHUTE[i][0], p[1] - CHUTE[i][1], p[2] - CHUTE[i][2]));
export const CHUTE_LONG = bends.reduce((n, l) => n + l, 0);
export function chuteAt(d: number): { p: P3; dir: P3 } {
  let left = clamp(d, 0, CHUTE_LONG - 1e-6);
  let i = 0;
  while (left > bends[i]) left -= bends[i++];
  const [a, b] = [CHUTE[i], CHUTE[i + 1]];
  const t = left / bends[i];
  return { p: [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as P3, dir: [0, 1, 2].map((k) => (b[k] - a[k]) / bends[i]) as P3 };
}

// --- dish and board: boxes that balls lie on or roll against -----------------------------------------------------------------------------------------------
export const DISH = { x: 2, front: -9.4, back: -6.2, floor: 1.5, rim: 2.5, wall: 0.25 };
export const BOARD = { x: 9.5, front: -13, back: 7.5, top: 0.6, rim: 1.7, wall: 0.6 };
export const BODY = 5.6;
type Box = [P3, P3];
const { x: DX, front: DF, back: DB, floor: DY, rim: DR, wall: DW } = DISH;
const { x: BX, front: BF, back: BB, rim: BR, wall: BW } = BOARD;
export const BOXES: Box[] = [
  [[-DX, 0, DF], [DX, DY, DB]], [[-DX - DW, 0, DF - DW], [DX + DW, DR, DF]], [[-DX - DW, 0, DF], [-DX, DR, DB + 1.4]], [[DX, 0, DF], [DX + DW, DR, DB + 1.4]],
  [[-BX - BW, 0, BF - BW], [BX + BW, BR, BF]], [[-BX - BW, 0, BB], [BX + BW, BR, BB + BW]], [[-BX - BW, 0, BF], [-BX, BR, BB]], [[BX, 0, BF], [BX + BW, BR, BB]],
];

// --- balls ---------------------------------------------------------------------------------------------------------------------------------------------------------
export const IN = 0; // in the glass or in a pocket
export const SLIDE = 1; // in the chute
export const OUT = 2; // in the dish or on the board
export const AWAY = 3; // eaten, a new one comes from above
const G = 981;

/** All balls, moved by position: each is put where it touches nothing, and its speed is what is left of the way. */
export class Balls {
  readonly at = new Float64Array(COUNT * 3);
  readonly speed = new Float64Array(COUNT * 3);
  readonly zone = new Uint8Array(COUNT);
  /** Way in the chute, or time since it was eaten. */
  readonly way = new Float64Array(COUNT);
  readonly size = new Float64Array(COUNT).fill(1);
  /** Balls that have come out, newest last. */
  out: number[] = [];
  /** Counts each time a ball drops into the dish. */
  drops = 0;
  asleep = false;
  private quiet = 0;
  /** Where they all were half a second ago: who has not moved since then lies still. */
  private readonly then = new Float64Array(COUNT * 3);
  private readonly old = new Float64Array(COUNT * 3);
  private pairs: number[] = [];
  private seed = 7;

  constructor() {
    for (let i = 0; i < COUNT; i++) this.above(i, i);
    for (let i = 0; i < 260; i++) this.step(1 / 60, 0, true, true);
    this.speed.fill(0);
  }
  private chance(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  /** Put it into the glass, on a spiral, so that no two are in the same place. */
  private above(i: number, k = 0): void {
    const a = k * 2.399 + this.chance() * 0.3;
    const r = 2.9 * Math.sqrt(((k * 0.618) % 1) * 0.9 + 0.05);
    this.at.set([r * Math.cos(a), GLOBE.y - 2 + (k ? (k / COUNT) * 5.4 : 4.6), r * Math.sin(a)], i * 3);
    this.speed.fill(0, i * 3, i * 3 + 3);
    this.zone[i] = IN;
  }
  copy(): { at: Float32Array; size: Float32Array } {
    return { at: Float32Array.from(this.at), size: Float32Array.from(this.size) };
  }
  wake(): void {
    this.asleep = false;
    this.quiet = 0;
    this.then.fill(0);
  }
  /** Take balls away, all or all but the newest few. New ones fall into the glass from above. */
  eat(keep = 0): void {
    const gone = this.out.splice(0, Math.max(0, this.out.length - keep));
    for (const i of gone) [this.zone[i], this.way[i]] = [AWAY, 0];
    if (gone.length) this.wake();
  }

  /** `turn` is the wheel about y. Without the roof the outlet is open to all that lie above it. */
  step(dt: number, turn: number, roof: boolean, force = false): boolean {
    if (this.asleep && !force) return false;
    const { at, speed, zone, old } = this;
    const pockets = Array.from({ length: POCKETS }, (_, k): P2 => {
      const a = (k / POCKETS) * 2 * Math.PI - turn;
      return [RING * Math.cos(a), RING * Math.sin(a)];
    });
    let busy = false;
    for (let i = 0; i < COUNT; i++) {
      if (zone[i] === AWAY) {
        this.way[i] += dt;
        busy = true;
        // One after the other, so that they do not land inside each other.
        if (this.way[i] > 0.35 && !this.crowded(i)) this.above(i);
        this.size[i] = zone[i] === AWAY ? Math.max(0, 1 - this.way[i] / 0.3) : 0.2;
      } else if (this.size[i] < 1) this.size[i] = Math.min(1, this.size[i] + dt * 5);
    }
    const parts = Math.max(1, Math.ceil(dt * 120 - 0.01));
    const h = dt / parts;
    for (let part = 0; part < parts; part++) {
      old.set(at);
      for (let i = 0; i < COUNT; i++) {
        const k = i * 3;
        if (zone[i] === AWAY) continue;
        if (zone[i] === SLIDE) {
          this.slide(i, h);
          busy = true;
          continue;
        }
        speed[k + 1] -= G * h;
        for (let c = 0; c < 3; c++) at[k + c] += speed[k + c] * h;
      }
      this.near();
      for (let n = 0; n < 7; n++) {
        for (let q = 0; q < this.pairs.length; q += 2) {
          const [a, b] = [this.pairs[q] * 3, this.pairs[q + 1] * 3];
          const [x, y, z] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
          const d2 = x * x + y * y + z * z;
          if (d2 >= 4 * BALL * BALL || d2 < 1e-9) continue;
          const d = Math.sqrt(d2);
          const push = (d - 2 * BALL) / d / 2;
          at[a] += x * push; at[a + 1] += y * push; at[a + 2] += z * push;
          at[b] -= x * push; at[b + 1] -= y * push; at[b + 2] -= z * push;
        }
        for (let i = 0; i < COUNT; i++) {
          if (zone[i] === IN) this.inside(i * 3, pockets, roof);
          else if (zone[i] === OUT) this.outside(i * 3);
        }
      }
      for (let i = 0; i < COUNT; i++) {
        const k = i * 3;
        if (zone[i] !== IN && zone[i] !== OUT) continue;
        const [x, y, z] = [at[k] - old[k], at[k + 1] - old[k + 1], at[k + 2] - old[k + 2]];
        const v = Math.hypot(x, y, z) / h;
        // Rubbing takes something away all the time, very slow ones stop.
        const keep = v < 1.6 ? 0.5 : zone[i] === OUT ? 0.992 : 0.985;
        if (v < 0.12) for (let c = 0; c < 3; c++) at[k + c] = old[k + c];
        speed[k] = (x / h) * keep;
        speed[k + 1] = (y / h) * keep;
        speed[k + 2] = (z / h) * keep;
        if (zone[i] === IN && at[k + 1] < PLATE + 0.15) [zone[i], this.way[i], speed[k]] = [SLIDE, 0, 60];
      }
    }
    this.quiet += dt;
    if (this.quiet > 0.5) {
      let far = 0;
      for (let k = 0; k < at.length; k++) far = Math.max(far, Math.abs(at[k] - this.then[k]));
      this.then.set(at);
      this.quiet = 0;
      this.asleep = far < 0.04 && !busy;
    }
    return true;
  }
  private crowded(i: number): boolean {
    for (let j = 0; j < COUNT; j++) if (j !== i && this.zone[j] === IN && this.at[j * 3 + 1] > GLOBE.y + 2.6 - 2 * BALL && Math.hypot(this.at[j * 3], this.at[j * 3 + 2]) < 2.4) return true;
    return false;
  }
  private near(): void {
    const { at, zone } = this;
    this.pairs = [];
    const far = 2 * BALL + 0.35;
    for (let i = 0; i < COUNT; i++) {
      if (zone[i] !== IN && zone[i] !== OUT) continue;
      for (let j = i + 1; j < COUNT; j++) {
        if (zone[j] !== zone[i]) continue;
        const [x, y, z] = [at[j * 3] - at[i * 3], at[j * 3 + 1] - at[i * 3 + 1], at[j * 3 + 2] - at[i * 3 + 2]];
        if (x < far && x > -far && y < far && y > -far && z < far && z > -far && x * x + y * y + z * z < far * far) this.pairs.push(i, j);
      }
    }
  }
  private slide(i: number, h: number): void {
    const k = i * 3;
    const { dir } = chuteAt(this.way[i]);
    // A rolling ball gets five sevenths of the slope. The tube brakes it a little.
    this.speed[k] += (-dir[1] * G * (5 / 7) - this.speed[k] * 5) * h;
    let next = this.way[i] + Math.max(20, this.speed[k]) * h;
    for (let j = 0; j < COUNT; j++) if (j !== i && this.zone[j] === SLIDE && this.way[j] > this.way[i] - 1e-9 && (this.way[j] !== this.way[i] || j > i)) next = Math.min(next, Math.max(this.way[i], this.way[j] - 2 * BALL));
    this.way[i] = next;
    const { p, dir: ahead } = chuteAt(next);
    this.at.set(p, k);
    if (next >= CHUTE_LONG - 0.01) {
      // Out through the flap.
      const v = Math.min(45, this.speed[k]);
      this.zone[i] = OUT;
      this.speed.set([ahead[0] * v * 0.3 + (this.chance() - 0.5) * 8, ahead[1] * v * 0.5, ahead[2] * v * 0.55], k);
      this.out.push(i);
      this.drops++;
    }
  }
  /** Ring edge of a round hole: a ball sinks into it as far as its edge lets it. */
  private inside(k: number, pockets: P2[], roof: boolean): void {
    const { at } = this;
    const off = (x: number, y: number, z: number, r: number): void => {
      const [dx, dy, dz] = [at[k] - x, at[k + 1] - y, at[k + 2] - z];
      const d = Math.hypot(dx, dy, dz);
      if (d >= r + BALL || d < 1e-6) return;
      const f = (r + BALL) / d;
      at[k] = x + dx * f; at[k + 1] = y + dy * f; at[k + 2] = z + dz * f;
    };
    // Glass.
    {
      const [x, y, z] = [at[k], at[k + 1] - GLOBE.y, at[k + 2]];
      const d = Math.hypot(x, y, z);
      if (d > GLOBE.r - BALL && at[k + 1] > FLOOR) {
        const f = (GLOBE.r - BALL) / d;
        at[k] = x * f; at[k + 1] = GLOBE.y + y * f; at[k + 2] = z * f;
      }
    }
    if (at[k + 1] > FLOOR - 0.1) {
      off(0, KNOB.y, 0, KNOB.r);
      if (roof) off(OUTLET[0], ROOF.y, OUTLET[1], ROOF.r);
    }
    if (at[k + 1] < FLOOR + BALL) {
      let [best, where] = [Infinity, pockets[0]];
      for (const p of pockets) {
        const d = Math.hypot(at[k] - p[0], at[k + 2] - p[1]);
        if (d < best) [best, where] = [d, p];
      }
      const [dx, dz] = [at[k] - where[0], at[k + 2] - where[1]];
      if (at[k + 1] < FLOOR - 0.02) {
        // In the pocket its wall takes the ball along.
        const room = POCKET - BALL;
        if (best > room) {
          at[k] = where[0] + (dx / best) * room;
          at[k + 2] = where[1] + (dz / best) * room;
        }
      } else if (best >= POCKET) at[k + 1] = Math.max(at[k + 1], FLOOR + BALL);
      else {
        // Over the edge: push away from the nearest point of it.
        const e = POCKET - best;
        const y = at[k + 1] - FLOOR;
        const d = Math.hypot(e, y);
        if (d < BALL && best > 1e-6) {
          const f = BALL / d - 1;
          at[k] -= (dx / best) * e * f;
          at[k + 2] -= (dz / best) * e * f;
          at[k + 1] += y * f;
        }
      }
    }
    if (at[k + 1] < PLATE + BALL) {
      const e = POCKET - Math.hypot(at[k] - OUTLET[0], at[k + 2] - OUTLET[1]);
      const rest = e <= 0 ? BALL : e >= BALL ? -9 : Math.sqrt(BALL * BALL - e * e);
      at[k + 1] = Math.max(at[k + 1], PLATE + rest);
    }
  }
  private outside(k: number): void {
    const { at } = this;
    at[k + 1] = Math.max(at[k + 1], BOARD.top + BALL);
    const far = Math.hypot(at[k], at[k + 2]);
    if (far < BODY + BALL && at[k + 2] > DISH.back && far > 1e-6) {
      at[k] *= (BODY + BALL) / far;
      at[k + 2] *= (BODY + BALL) / far;
    }
    for (const [low, high] of BOXES) {
      const [x, y, z] = [clamp(at[k], low[0], high[0]), clamp(at[k + 1], low[1], high[1]), clamp(at[k + 2], low[2], high[2])];
      const [dx, dy, dz] = [at[k] - x, at[k + 1] - y, at[k + 2] - z];
      const d = Math.hypot(dx, dy, dz);
      if (d >= BALL) continue;
      if (d < 1e-6) at[k + 1] = high[1] + BALL;
      else {
        const f = BALL / d;
        at[k] = x + dx * f; at[k + 1] = y + dy * f; at[k + 2] = z + dz * f;
      }
    }
  }
}
/** The flap in front of the dish opens as far as the ball below it needs. */
export const flapFor = (balls: Balls): number => {
  let open = 0;
  for (let i = 0; i < COUNT; i++) {
    if (balls.zone[i] === SLIDE) open = Math.max(open, smooth(CHUTE_LONG - 1.6, CHUTE_LONG - 0.3, balls.way[i]));
    if (balls.zone[i] === OUT && balls.at[i * 3 + 2] > DISH.back - 0.9 && balls.at[i * 3 + 1] > DISH.floor + 1.2) open = 1;
  }
  return open;
};
