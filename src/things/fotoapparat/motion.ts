import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A camera with real optics. Centimetres and seconds. The light runs along x: the picture wall stands at x = 0, the lens in front of it,
 * the toys further out. y is up and z is to the right as the camera sees it, both counted from the middle of the lens.
 */

// --- lens --------------------------------------------------------------------------------------------------------------------------------------
/** Two lenses, one on each side of the hole. */
export const GAP = 0.55;
export const FOCAL = 6.6;
export const WALL: [number, number] = [4.4, 3.3];
/** Half of the hole when it is wide open, and when it is as small as a needle's. */
export const OPEN = 1;
export const TINY = 0.07;

/** Where a ray meets the front lens, and how steeply it goes on from there: `[of p, of a]`, p on the wall, a in the hole. */
export interface Way {
  rear: [number, number];
  front: [number, number];
  slope: [number, number];
}
/** Follow the light backwards, from the wall through the hole. `v` is where the hole stands, without glass it goes straight on. */
export function way(v: number, glass = true): Way {
  const power = glass ? 1 / FOCAL : 0;
  const long = v - GAP;
  // b meets the rear lens; it has to come through the hole at a.
  const k = 1 / (1 + GAP / long - GAP * power);
  const rear: Way['rear'] = [(k * GAP) / long, k];
  const inside = [(rear[0] - 1) / long - rear[0] * power, rear[1] / long - rear[1] * power];
  const front: Way['front'] = [GAP * inside[0], 1 + GAP * inside[1]];
  return { rear, front, slope: [inside[0] - front[0] * power, inside[1] - front[1] * power] };
}
/** Height of the ray at the place x in front of the lens. */
export const hit = (w: Way, v: number, x: number, p: number, a: number): number => (w.front[0] + (x - v - GAP) * w.slope[0]) * p + (w.front[1] + (x - v - GAP) * w.slope[1]) * a;
/** How far the rays that end in one point of the wall lie apart at the place x, for a hole of radius 1. 0 is sharp. */
export const spread = (v: number, x: number, glass = true): number => hit(way(v, glass), v, x, 0, 1);

/** Where the hole has to stand so that something at x is sharp. */
export function sharp(x: number): number {
  // Beyond twice the focal length lies the other solution, for a lens close to the toy.
  let [low, high] = [3.6, 7.2];
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (spread(mid, x) > 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
/** The wall point that a thing at x and height y lands on, through the middle of the hole. */
export function lands(v: number, x: number, y: number): number {
  const w = way(v);
  return y / (w.front[0] + (x - v - GAP) * w.slope[0]);
}

// --- the toys -------------------------------------------------------------------------------------------------------------------------------------
export type V3 = [number, number, number];
export interface Part {
  kind: 'ball' | 'box' | 'roof';
  at: V3;
  /** Ball: the three radii. Box: its three sides. Roof: width along x, height, length along z. */
  size: V3;
  colour: string;
}
export interface Toy {
  id: 'ente' | 'haus' | 'baum';
  at: V3;
  yaw: number;
  parts: Part[];
}
export const GROUND = -2.45;
const [YELLOW, ORANGE, INK, WALLS, SLATE, DOOR, GLASS, LEAF, LEAF2, BARK] = ['#F3C22F', '#E07B28', '#20262A', '#EFE9DB', '#47606E', '#9A6B43', '#8FBBD0', '#5C9450', '#6FA85C', '#80603F'];
const ball = (x: number, y: number, z: number, a: number, b: number, c: number, colour: string): Part => ({ kind: 'ball', at: [x, y, z], size: [a, b, c], colour });
const box = (x: number, y: number, z: number, a: number, b: number, c: number, colour: string): Part => ({ kind: 'box', at: [x, y, z], size: [a, b, c], colour });
export const TOYS: Toy[] = [
  {
    id: 'ente',
    at: [16.6, GROUND, 1.1],
    yaw: -0.75,
    parts: [
      ball(0, 0.95, 0, 1.55, 0.98, 1.1, YELLOW),
      ball(1.25, 1.35, 0, 0.62, 0.5, 0.52, YELLOW),
      ball(-0.85, 2.4, 0, 0.86, 0.84, 0.82, YELLOW),
      ball(-1.75, 2.28, 0, 0.5, 0.16, 0.36, ORANGE),
      ball(-1.35, 2.68, 0.52, 0.15, 0.17, 0.12, INK),
      ball(-1.35, 2.68, -0.52, 0.15, 0.17, 0.12, INK),
      ball(0.25, 1.15, 0.95, 0.85, 0.5, 0.26, '#E3AE1F'),
      ball(0.25, 1.15, -0.95, 0.85, 0.5, 0.26, '#E3AE1F'),
    ],
  },
  {
    id: 'haus',
    at: [22.4, GROUND, -3.4],
    yaw: -0.3,
    parts: [
      box(0, 1.6, 0, 3.4, 3.2, 3.8, WALLS),
      { kind: 'roof', at: [0, 3.2, 0], size: [4.2, 2, 4.4], colour: SLATE },
      box(0.7, 4.9, 1, 0.6, 1.5, 0.6, '#A9765A'),
      box(-1.72, 0.95, -0.95, 0.12, 1.9, 1, DOOR),
      box(-1.72, 1.85, 0.85, 0.12, 1.1, 1.1, GLASS),
      box(-0.75, 1.85, -1.92, 0.9, 1, 0.1, GLASS),
      box(0.75, 1.85, -1.92, 0.9, 1, 0.1, GLASS),
    ],
  },
  {
    id: 'baum',
    at: [27.6, GROUND, 4.2],
    yaw: 0,
    parts: [box(0, 1.6, 0, 0.75, 3.2, 0.75, BARK), ball(0, 4.6, 0, 2.3, 2.1, 2.3, LEAF), ball(-0.2, 6.5, 0.2, 1.65, 1.6, 1.65, LEAF2), ball(-0.7, 4, 1.4, 1.35, 1.2, 1.3, LEAF2), ball(-0.6, 4.1, -1.5, 1.3, 1.2, 1.2, LEAF)],
  },
];
/** Green board below the toys: from x, to x, half its width. */
export const BOARD: V3 = [10.6, 31, 8.2];
const GREEN = '#A9BE86';

const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as V3;
const LIGHT: V3 = [-0.52, 0.76, -0.39];
/** A toy, ready for the rays. They are turned into its own frame. */
interface Group {
  x: number;
  y: number;
  z: number;
  cos: number;
  sin: number;
  middle: number;
  round2: number;
  light: V3;
  /** Balls: place, one over the radii, colour. */
  balls: Float64Array;
  /** Flat sides: normal and distance, `solids` says where the sides of each one start, and its colour. */
  sides: Float64Array;
  solids: Float64Array;
}
const GROUPS: Group[] = TOYS.map((toy) => {
  const [cos, sin] = [Math.cos(toy.yaw), Math.sin(toy.yaw)];
  const [balls, sides, solids]: number[][] = [[], [], []];
  for (const { kind, at, size: [a, b, c], colour } of toy.parts) {
    if (kind === 'ball') {
      balls.push(...at, 1 / a, 1 / b, 1 / c, ...rgb(colour));
      continue;
    }
    const slope = Math.hypot(b, a / 2);
    const planes = kind === 'box'
      ? [[1, 0, 0, a / 2], [-1, 0, 0, a / 2], [0, 1, 0, b / 2], [0, -1, 0, b / 2], [0, 0, 1, c / 2], [0, 0, -1, c / 2]]
      : [[b / slope, a / 2 / slope, 0, (a * b) / 2 / slope], [-b / slope, a / 2 / slope, 0, (a * b) / 2 / slope], [0, -1, 0, 0], [0, 0, 1, c / 2], [0, 0, -1, c / 2]];
    solids.push(sides.length, sides.length + planes.length * 4, ...rgb(colour));
    for (const [nx, ny, nz, d] of planes) sides.push(nx, ny, nz, d + nx * at[0] + ny * at[1] + nz * at[2]);
  }
  const top = Math.max(...toy.parts.map((p) => p.at[1] + p.size[1] / (p.kind === 'box' ? 2 : 1)));
  const wide = Math.max(...toy.parts.map((p) => Math.hypot(p.at[0], p.at[2]) + (p.kind === 'ball' ? Math.max(p.size[0], p.size[2]) : Math.hypot(p.size[0], p.size[2]) / 2)));
  return {
    x: toy.at[0], y: toy.at[1], z: toy.at[2], cos, sin, middle: top / 2, round2: (top / 2) ** 2 + wide ** 2,
    light: [LIGHT[0] * cos - LIGHT[2] * sin, LIGHT[1], LIGHT[0] * sin + LIGHT[2] * cos],
    balls: Float64Array.from(balls), sides: Float64Array.from(sides), solids: Float64Array.from(solids),
  };
});
const FIELD = rgb(GREEN);

/**
 * What a ray meets that leaves the point (x, y, z) in the direction (1, dy, dz). Runs some hundred thousand times for one picture,
 * so it is written with plain numbers and without any small arrays.
 */
export function look(x: number, y: number, z: number, dy: number, dz: number, out: V3): V3 {
  let near = Infinity;
  // The hall: light above, a little darker below.
  const up = clamp(0.5 + dy * 0.9);
  let red = 178 + 44 * up;
  let green = 186 + 40 * up;
  let blue = 190 + 38 * up;
  if (dy < 0) {
    const t = (GROUND - y) / dy;
    const gx = x + t;
    const gz = z + t * dz;
    if (gx > BOARD[0] && gx < BOARD[1] && gz < BOARD[2] && gz > -BOARD[2]) {
      near = t;
      red = FIELD[0];
      green = FIELD[1];
      blue = FIELD[2];
    }
  }
  const long2 = 1 + dy * dy + dz * dz;
  for (let i = 0; i < GROUPS.length; i++) {
    const g = GROUPS[i];
    const ox = x - g.x;
    const oy = y - g.y;
    const oz = z - g.z;
    // Does it come near at all?
    const my = oy - g.middle;
    const along = -(ox + my * dy + oz * dz) / long2;
    const cx = ox + along;
    const cy = my + along * dy;
    const cz = oz + along * dz;
    if (cx * cx + cy * cy + cz * cz > g.round2) continue;
    const px = ox * g.cos - oz * g.sin;
    const pz = ox * g.sin + oz * g.cos;
    const ex = g.cos - dz * g.sin;
    const ez = g.sin + dz * g.cos;
    const { balls, sides, solids, light } = g;
    for (let b = 0; b < balls.length; b += 9) {
      const ix = balls[b + 3];
      const iy = balls[b + 4];
      const iz = balls[b + 5];
      const qx = (px - balls[b]) * ix;
      const qy = (oy - balls[b + 1]) * iy;
      const qz = (pz - balls[b + 2]) * iz;
      const wx = ex * ix;
      const wy = dy * iy;
      const wz = ez * iz;
      const a = wx * wx + wy * wy + wz * wz;
      const h = qx * wx + qy * wy + qz * wz;
      const d = h * h - a * (qx * qx + qy * qy + qz * qz - 1);
      if (d <= 0) continue;
      const t = (-h - Math.sqrt(d)) / a;
      if (t >= near || t < 0) continue;
      near = t;
      const nx = (qx + t * wx) * ix;
      const ny = (qy + t * wy) * iy;
      const nz = (qz + t * wz) * iz;
      const shine = 0.6 + 0.48 * Math.max(0, (nx * light[0] + ny * light[1] + nz * light[2]) / Math.sqrt(nx * nx + ny * ny + nz * nz));
      red = balls[b + 6] * shine;
      green = balls[b + 7] * shine;
      blue = balls[b + 8] * shine;
    }
    for (let k = 0; k < solids.length; k += 5) {
      let enter = 0;
      let leave = near;
      let side = -1;
      for (let j = solids[k]; j < solids[k + 1]; j += 4) {
        const speed = sides[j] * ex + sides[j + 1] * dy + sides[j + 2] * ez;
        const gap = sides[j + 3] - (sides[j] * px + sides[j + 1] * oy + sides[j + 2] * pz);
        if (speed < 0) {
          const t = gap / speed;
          if (t > enter) {
            enter = t;
            side = j;
          }
        } else if (speed > 0) {
          const t = gap / speed;
          if (t < leave) leave = t;
        } else if (gap < 0) leave = -1;
        if (enter >= leave) break;
      }
      if (side < 0 || enter >= leave) continue;
      near = enter;
      const shine = 0.6 + 0.48 * Math.max(0, sides[side] * light[0] + sides[side + 1] * light[1] + sides[side + 2] * light[2]);
      red = solids[k + 2] * shine;
      green = solids[k + 3] * shine;
      blue = solids[k + 4] * shine;
    }
  }
  out[0] = red < 255 ? red : 255;
  out[1] = green < 255 ? green : 255;
  out[2] = blue < 255 ? blue : 255;
  return out;
}

// --- the picture ----------------------------------------------------------------------------------------------------------------------------------
export const PIXELS: [number, number] = [104, 78];
/** Rays per pixel in all, and how many of them at a time. */
export const RAYS = 48;
export const AT_ONCE = 8;
/** Every pixel starts at another place of the hole, or one would see several sharp pictures instead of one blurred one. Always the same grain. */
const GRAIN = new Float32Array(PIXELS[0] * PIXELS[1] * 2);
for (let i = 0, seed = 7; i < GRAIN.length; i++) {
  seed = (seed * 48271) % 2147483647;
  GRAIN[i] = seed / 2147483647;
}

/** What falls on the wall. Row 0 is the bottom, column 0 is z = -2.2. It gets better with every pass. */
export class Picture {
  private sum = new Float32Array(PIXELS[0] * PIXELS[1] * 3);
  readonly data = new Uint8Array(PIXELS[0] * PIXELS[1] * 4);
  rays = 0;
  private key = '';

  get done(): boolean {
    return this.rays >= RAYS;
  }

  /** One more pass. Says whether anything has changed. */
  pass(v: number, hole: number, glass: boolean): boolean {
    const key = `${v.toFixed(3)}|${hole.toFixed(3)}|${glass}`;
    if (key !== this.key) {
      this.key = key;
      this.rays = 0;
      this.sum.fill(0);
    }
    if (this.done) return false;
    const [wide, high] = PIXELS;
    const w = way(v, glass);
    const x = v + GAP;
    const [fp, fa, sp, sa] = [...w.front, ...w.slope];
    const { sum, data, rays } = this;
    const n = rays + AT_ONCE;
    const colour: V3 = [0, 0, 0];
    for (let k = rays; k < n; k++) {
      const [turnK, farK] = [k * 0.7548776662, k * 0.5698402909];
      const [dy, dz] = [((k * 0.8191725134) % 1) - 0.5, ((k * 0.6710436067) % 1) - 0.5];
      for (let row = 0, i = 0, j = 0; row < high; row++) {
        const py = ((row + 0.5 + dy) / high - 0.5) * WALL[1];
        for (let col = 0; col < wide; col++, i += 3, j += 2) {
          const pz = ((col + 0.5 + dz) / wide - 0.5) * WALL[0];
          const turn = 2 * Math.PI * (turnK + GRAIN[j]);
          const far = hole * Math.sqrt((farK + GRAIN[j + 1]) % 1);
          const ay = far * Math.sin(turn);
          const az = far * Math.cos(turn);
          look(x, fp * py + fa * ay, fp * pz + fa * az, sp * py + sa * ay, sp * pz + sa * az, colour);
          sum[i] += colour[0];
          sum[i + 1] += colour[1];
          sum[i + 2] += colour[2];
        }
      }
    }
    for (let i = 0, j = 0; j < data.length; i += 3, j += 4) {
      data[j] = sum[i] / n;
      data[j + 1] = sum[i + 1] / n;
      data[j + 2] = sum[i + 2] / n;
      data[j + 3] = 255;
    }
    this.rays += AT_ONCE;
    return true;
  }
}

// --- the hole ----------------------------------------------------------------------------------------------------------------------------------------
export const BLADES = 7;
/** Blades are pieces of a ring. They turn about a pin, so the middle of the ring wanders off and covers the hole. */
export const BLADE = { inner: 1.06, pin: 1.5 };
export const bladeTurn = (hole: number): number => 2 * Math.asin((BLADE.inner - hole) / (2 * BLADE.pin));
export const holeOf = (turn: number): number => BLADE.inner - 2 * BLADE.pin * Math.sin(turn / 2);

// --- the lens moves in a thread ------------------------------------------------------------------------------------------------------------------------
export const NEAR = sharp(15.2);
export const FAR = sharp(29);
/** One turn of the ring brings the lens this far out. */
export const PITCH = 2.7;
export const ringTurn = (v: number): number => ((v - FAR) / PITCH) * 2 * Math.PI;

// --- the camera -----------------------------------------------------------------------------------------------------------------------------------------
/** A click in slow motion: first curtain up, first down, second down, second up again. */
export const CLICK = { shut: 0.35, open: 0.9, hold: 0.35, close: 0.9, dark: 0.3, free: 0.45 };
const ENDS = Object.values(CLICK).reduce<number[]>((all, t) => [...all, t + (all.at(-1) ?? 0)], []);
export const CLICK_TIME = ENDS[5];
export const SHOW = 3.2;

export class Camera {
  on = false;
  /** What the hand wants: 0 far to 1 near, 0 small hole to 1 open. */
  focus = 0;
  open = 0.8;
  v: number;
  hole: number;
  /** 0 the lens is in its place, 1 it is gone. */
  away = 0;
  without = false;
  /** Seconds since the button was pressed, -1 for none. */
  click = -1;
  shown = 0;
  /** Finger on the button. */
  press = 0;
  clicks = 0;
  /** The display holds the photo that has just been taken. */
  readonly photo = new Uint8Array(PIXELS[0] * PIXELS[1] * 4);
  readonly picture = new Picture();
  fresh = true;
  private since = 1;
  photos = 0;

  constructor() {
    this.sharpen('ente');
    this.v = this.aim;
    this.hole = this.wish;
  }
  static at(v: number): number {
    return clamp((v - FAR) / (NEAR - FAR));
  }
  get aim(): number {
    return mix(FAR, NEAR, this.focus);
  }
  get wish(): number {
    return TINY * (OPEN / TINY) ** this.open;
  }
  get glass(): boolean {
    return this.away < 0.02;
  }
  /** Turn the ring until this toy is sharp, as the camera does by itself when one taps on it. */
  sharpen(id: Toy['id']): void {
    const toy = TOYS.find((t) => t.id === id)!;
    this.focus = Camera.at(sharp(toy.at[0] - (id === 'ente' ? 0.7 : 1.5)));
  }
  shoot(): void {
    if (this.click < 0) this.click = 0;
  }

  /** The two curtains: how far each covers the wall. The first hangs from above, the second from below. */
  get curtains(): [number, number] {
    const t = this.click;
    if (t < 0) return [0, 0];
    const [shut, open, hold, close, dark] = ENDS;
    return [smooth(0, shut, t) * (1 - smooth(shut, open, t)), smooth(hold, close, t) * (1 - smooth(dark, ENDS[5], t))];
  }
  get dark(): boolean {
    return this.click > 0.12 && this.click < ENDS[4];
  }
  get calm(): boolean {
    return this.v === this.aim && this.hole === this.wish && this.away === (this.without ? 1 : 0) && this.click < 0 && this.shown === 0 && this.press === 0 && this.picture.done && !this.fresh;
  }

  step(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) < speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    this.v = go(this.v, this.aim, 1.1);
    this.hole = go(this.hole, this.wish, 1.4 * Math.max(0.12, this.hole));
    this.away = go(this.away, this.without ? 1 : 0, 0.8);
    this.press = go(this.press, this.click >= 0 && this.click < 0.5 ? 1 : 0, 7);
    if (this.click >= 0) {
      const old = this.click;
      this.click += dt;
      // The curtain slams at the start and at the end.
      if ((old < ENDS[0] && this.click >= ENDS[0]) || (old < ENDS[3] && this.click >= ENDS[3])) this.clicks++;
      if (old < ENDS[4] && this.click >= ENDS[4]) {
        this.photo.set(this.picture.data);
        this.photos++;
        this.shown = SHOW;
      }
      if (this.click >= CLICK_TIME) this.click = -1;
    } else if (this.shown > 0) this.shown = Math.max(0, this.shown - dt);
    // While the lens is on its way out, half of the light still goes through it: the picture changes when it is gone.
    // Thirty pictures a second are enough.
    this.since += dt;
    if (this.since < 0.03) return;
    this.since = 0;
    this.fresh = this.picture.pass(this.v, this.hole, this.away < 0.5);
  }
}

/** Light on the wall: twice as wide a hole lets four times as much in. The camera waits longer for a small one, but only up to a point. */
export const bright = (hole: number): number => mix(0.34, 1, clamp((hole / OPEN) ** 0.7));

/** The display makes up for that, until there is too little light. */
export const shines = (hole: number): number => mix(0.5, 1, smooth(TINY, 0.3, hole));

// --- the ride: light from the duck's head ------------------------------------------------------------------------------------------------------------------
export const RIDE = { lens: 0.3, wall: 0.52, board: 0.74 };
