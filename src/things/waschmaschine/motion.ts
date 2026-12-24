import { clamp } from '../../engine/opening';

/**
 * Front loading washing machine. Metres, seconds, litres (= kilograms of water), turns per minute.
 * The drum is seen from the front, x to the left, y up, middle of the drum at 0. It turns clockwise as seen by us.
 */
export const DRUM = { r: 0.24, deep: 0.32, holes: 40 };
export const TUB = { r: 0.268, deep: 0.36 };
export const G = 9.81;
export const LAUNDRY = {
  /** Dry weight, kg. */
  dry: 3,
  /** Litres that one kilogram soaks up at most. */
  soak: 2,
};
export const SPIN = { wash: 55, most: 1400 };
export const FILL = { litres: 18, rate: 2 };
const PUMP = 2.2;
/** Litres in the tub that must be gone before the drum may turn fast. */
export const LOW = 0.6;

export const speed = (rpm: number): number => (rpm * 2 * Math.PI) / 60;
/** How many times its own weight presses things against the drum. */
export const press = (rpm: number, r = DRUM.r): number => (speed(rpm) ** 2 * r) / G;
/** Below this the laundry falls down again at the top, turns per minute. */
export const sticks = (r: number): number => (Math.sqrt(G / r) * 60) / (2 * Math.PI);
/** Water that stays in the laundry however long it spins, litres per kilogram. */
export const rest = (rpm: number): number => Math.min(LAUNDRY.soak, 0.2 + 3.68 * Math.max(0.01, press(rpm)) ** -0.4);

/** Real speed up to here; faster turning is shown slower, or it would only flicker. */
const REAL = 72;
export const shown = (rpm: number): number => (rpm <= REAL ? rpm : REAL + ((rpm - REAL) * 100) / (SPIN.most - REAL));

/** Setting of the slide to turns per minute: first half washing, second half spinning. */
export const wish = (slide: number): number => (slide < 0.04 ? 0 : slide <= 0.5 ? 2 * SPIN.wash * slide : SPIN.wash * (SPIN.most / SPIN.wash) ** (2 * slide - 1));

/** Litres in a lying round tank filled up to `h` above its lowest point. */
export function litres(h: number, r: number, deep: number): number {
  const x = clamp(h, 0, 2 * r);
  return (r * r * Math.acos((r - x) / r) - (r - x) * Math.sqrt(Math.max(0, 2 * r * x - x * x))) * deep * 1000;
}
export function level(amount: number, r: number, deep: number): number {
  let [lo, hi] = [0, 2 * r];
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (litres(m, r, deep) < amount) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** One piece of laundry. */
export interface Piece {
  /** Place, and speed while it falls. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Lies at the wall of the drum. */
  held: boolean;
  /** Own turning, radians. */
  turn: number;
}
/** Distance from the middle at which a piece lies, and how far from the lowest point it comes to rest (radians). */
export const PLACE: { r: number; at: number }[] = [
  { r: 0.18, at: -0.62 },
  { r: 0.185, at: -0.2 },
  { r: 0.18, at: 0.22 },
  { r: 0.18, at: 0.66 },
  { r: 0.115, at: -0.62 },
  { r: 0.11, at: 0.05 },
  { r: 0.115, at: 0.7 },
  { r: 0.175, at: 1.05 },
  { r: 0.175, at: -1.02 },
];

export interface Washer {
  /** Angle of the drum in radians, as shown. */
  angle: number;
  rpm: number;
  /** Litres still to come from the tap. */
  tap: number;
  /** Litres: in the tub, in the laundry, loose in the drum (only without holes), pumped away. */
  tub: number;
  wet: number;
  drum: number;
  gone: number;
  pumping: boolean;
  pieces: Piece[];
  /** Litres per second that fly out through the holes. */
  out: number;
}
export const parked = (): Washer => ({
  angle: 0,
  rpm: 0,
  tap: 0,
  tub: 0,
  wet: 0,
  drum: 0,
  gone: 0,
  pumping: false,
  out: 0,
  pieces: PLACE.map(({ r, at }) => ({ x: r * Math.sin(at), y: -r * Math.cos(at), vx: 0, vy: 0, held: true, turn: at })),
});

/**
 * A piece at the wall goes round with the drum. It leaves the wall where its weight pulls it inwards more strongly than it
 * is pressed outwards, and then flies like a ball that was thrown.
 */
function move(p: Piece, place: { r: number; at: number }, w: number, dt: number): Piece {
  const { r } = place;
  if (p.held) {
    // Angle from the lowest point; the drum turns so that it grows.
    let a = Math.atan2(p.x, -p.y);
    if (w < 0.4) {
      // Standing drum: what lies too high slides down.
      const goal = place.at;
      if (Math.abs(a - goal) < 0.002) return p;
      const step = clamp((goal - a) * 4 * dt, -3 * dt, 3 * dt);
      a += step;
      return { ...p, x: r * Math.sin(a), y: -r * Math.cos(a), vx: 0, vy: 0, turn: p.turn + step };
    }
    a += w * dt;
    const next = { ...p, x: r * Math.sin(a), y: -r * Math.cos(a), turn: p.turn + w * dt };
    if (w * w * r + G * Math.cos(a) < 0) return { ...next, held: false, vx: w * r * Math.cos(a), vy: w * r * Math.sin(a) };
    return next;
  }
  const [x, y, vy] = [p.x + p.vx * dt, p.y + p.vy * dt - (G * dt * dt) / 2, p.vy - G * dt];
  const far = Math.hypot(x, y);
  // Down again at the wall.
  if (far >= r && x * p.vx + y * vy > 0) return { x: (x / far) * r, y: (y / far) * r, vx: 0, vy: 0, held: true, turn: p.turn };
  return { ...p, x, y, vy, turn: p.turn + 2.5 * dt };
}

const near = (from: number, to: number, by: number): number => from + clamp(to - from, -by, by);

/** One moment further. `slide` 0 to 1 is the wanted speed, `holes` is false in the experiment. */
export function step(s: Washer, dt: number, slide: number, holes: boolean): Washer {
  let { tub, wet, drum, gone, tap } = s;
  const total = LAUNDRY.dry * LAUNDRY.soak;
  // Water in. Without holes it only gets as far as the drum.
  const come = Math.min(tap, FILL.rate * dt);
  tap -= come;
  if (holes) {
    tub += come + drum;
    drum = 0;
  } else drum += come;

  // First pump, then spin: with a tub full of water the drum could not get fast.
  const wanted = wish(slide);
  const fast = wanted > SPIN.wash + 1;
  const pumping = fast && (tub > 0.001 || (holes && s.out > 0));
  const away = pumping ? Math.min(tub, PUMP * dt) : 0;
  tub -= away;
  gone += away;
  const goal = fast && (tub > LOW || tap > 0) ? SPIN.wash : wanted;
  const rpm = near(s.rpm, goal, (22 + s.rpm * 0.3) * dt);

  // The laundry drinks what it can reach, and gives back what is flung out.
  const pool = holes ? tub : drum;
  // Without holes the laundry lies in the ring of water: it stays soaked, half of the water at most.
  const keeps = holes ? LAUNDRY.dry * rest(rpm) : Math.max(LAUNDRY.dry * rest(rpm), Math.min(total, (wet + drum) / 2));
  let out = 0;
  if (wet > keeps + 0.002) {
    const flung = (wet - keeps) * (1 - Math.exp(-dt / 2.5));
    wet -= flung;
    if (holes) tub += flung;
    else drum += flung;
    out = flung / dt;
  } else if (pool > 0 && wet < Math.min(total, keeps) - 1e-5 && (keeps >= total || !holes)) {
    const drink = Math.min(pool, (Math.min(total, keeps) - wet) * (1 - Math.exp(-dt / 1.2)), 2.5 * dt);
    if (drink > 1e-5) {
      wet += drink;
      if (holes) tub -= drink;
      else drum -= drink;
    }
  }

  const w = speed(shown(rpm));
  // Small steps, so that a falling piece meets the wall in the right place.
  const parts = Math.max(1, Math.ceil(dt / 0.009));
  let pieces = s.pieces;
  for (let i = 0; i < parts; i++) {
    const next = pieces.map((p, k) => move(p, PLACE[k], w, dt / parts));
    if (next.some((p, k) => p !== pieces[k])) pieces = next;
  }
  return { angle: s.angle + w * dt, rpm, tap, tub, wet, drum, gone, pumping, pieces, out };
}

/** Thickness of the ring of water at the wall of a drum without holes, metres. */
export const ring = (amount: number): number => DRUM.r - Math.sqrt(Math.max(0, DRUM.r ** 2 - amount / 1000 / (Math.PI * DRUM.deep)));
