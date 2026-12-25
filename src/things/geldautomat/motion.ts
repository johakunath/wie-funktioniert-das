import type { P2 } from '../../engine/kit';
import { clamp } from '../../engine/opening';

/**
 * Cash machine, seen from the side. One unit is one centimetre. The customer stands on the +x side.
 * Notes run in the x-y plane, their long side lies along z.
 */
export const NOTE = { long: 14, high: 7.2, thick: 0.01 };
export type Kind = 0 | 1 | 2;
export const WORTH = [5, 10, 20] as const;
/** Floors of the three boxes, and the face of the first note in each. */
export const FLOORS = [4, 18, 32] as const;
export const FACE = 8;
/** Channel all notes run up in, the feeler that measures them, the gate, the pile, the slot. */
export const CHANNEL = 12;
export const FEELER = 54;
export const GATE = 60.2;
export const TRAY: P2 = [21.6, 90];
export const SLOT = 34;
export const OUTSIDE = SLOT + 1.4;
export const LOST: P2 = [-7, 90];
export const BIN: P2 = [-10, 50.3];
export const BEND = 3.6; // radius of the way into the box

// --- the way of a note ---------------------------------------------------------------------------------------------------------------------------
const STEP = 0.25;
const smooth01 = (t: number): number => t * t * (3 - 2 * t);
export interface Way {
  points: P2[];
  long: number;
  /** Way from the start to the feeler and to the gate. */
  feeler: number;
  gate: number;
}
function build(kind: Kind, good: boolean): Way {
  const y0 = FLOORS[kind] + 6;
  const raw: P2[] = [[FACE, y0], [FACE, y0 + 4]];
  for (let i = 1; i <= 24; i++) raw.push([FACE + (CHANNEL - FACE) * smooth01(i / 24), y0 + 4 + (7 * i) / 24]);
  raw.push([CHANNEL, GATE]);
  const arc = (cx: number, cy: number, r: number, from: number, to: number): void => {
    for (let i = 1; i <= 20; i++) {
      const a = from + ((to - from) * i) / 20;
      raw.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  if (good) {
    raw.push([CHANNEL, TRAY[1] - 6]);
    arc(CHANNEL + 6, TRAY[1] - 6, 6, Math.PI, Math.PI / 2);
    raw.push(TRAY);
  } else {
    arc(CHANNEL - BEND, GATE, BEND, 0, Math.PI / 2);
    raw.push([4.5, GATE + BEND]);
    // Out of the last rollers it falls into the box.
    for (let i = 1; i <= 24; i++) raw.push([4.5 + ((BIN[0] - 4.5) * i) / 24, GATE + BEND + (BIN[1] - GATE - BEND) * (i / 24) ** 2]);
  }
  // The same distance from point to point, so that a place is found at once.
  const points: P2[] = [raw[0]];
  let over = 0;
  let long = 0;
  for (let i = 1; i < raw.length; i++) {
    const [a, b] = [raw[i - 1], raw[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let at = STEP - over; at <= d; at += STEP) points.push([a[0] + ((b[0] - a[0]) * at) / d, a[1] + ((b[1] - a[1]) * at) / d]);
    over = (over + d) % STEP;
    long += d;
  }
  points.push(raw[raw.length - 1]);
  const at = (y: number): number => STEP * points.findIndex((p) => p[1] >= y);
  return { points, long, feeler: at(FEELER), gate: at(GATE) };
}
const WAYS = ([0, 1, 2] as Kind[]).map((k) => [build(k, false), build(k, true)]);
export const way = (kind: Kind, good: boolean): Way => WAYS[kind][good ? 1 : 0];
/** Place at `s` along a way. Before its start and behind its end it goes on straight. */
export function placeOn(w: Way, s: number): P2 {
  const last = w.points.length - 1;
  const f = s / STEP;
  const i = clamp(Math.floor(f), 0, last - 1);
  const [a, b] = [w.points[i], w.points[i + 1]];
  // The last piece may be shorter than the others: use its direction only.
  const short = i === last - 1 ? Math.max(0.02, Math.hypot(b[0] - a[0], b[1] - a[1])) / STEP : 1;
  const t = (f - i) / short;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// --- running -------------------------------------------------------------------------------------------------------------------------------------------
/** Speed of the rollers, about ten times slower than in a real machine. */
export const SPEED = 34;
/** From one note to the next: its height and a gap in which the gate has time to turn. */
export const PITCH = NOTE.high + 7;
export const FULL = 6;
export const WAIT = 20;

export interface Note {
  kind: Kind;
  /** Two that stick together. */
  double: boolean;
  s: number;
  /** How thick the feeler has found it so far, in notes. */
  felt: number;
  /** Decided once half of it has passed the feeler. */
  good: boolean | null;
}
export type Phase = 'fetch' | 'out' | 'wait' | 'back' | 'taken';
export interface Machine {
  /** What is still to be fetched. */
  want: Kind[];
  running: Note[];
  pile: Kind[];
  bin: { kind: Kind; double: boolean }[];
  /** Notes that nobody took. */
  lost: Kind[];
  stock: [number, number, number];
  phase: Phase;
  /** Place of the bundle: 0 on the tray, 1 out of the slot, -1 in the box for forgotten notes; 2 is in the hand. */
  bundle: number;
  waited: number;
  /** Way the rollers have run, and how fast: backwards while forgotten money is pulled in. */
  run: number;
  speed: number;
  feeler: number;
  gate: number;
  /** Where the gate is going: 0 lets the note up to the pile, 1 throws it into the box. */
  gateTo: 0 | 1;
  shutter: number;
  lamp: 'none' | 'good' | 'bad';
  lampFor: number;
  given: number;
  landed: number;
  /** The next note is a second try, for two that stuck together. */
  again: boolean;
}
export const STOCK = 2600;
export const machine = (): Machine => ({
  want: [], running: [], pile: [], bin: [], lost: [], stock: [STOCK, STOCK, STOCK], phase: 'fetch', bundle: 0, waited: 0,
  run: 0, speed: 0, feeler: 0, gate: 0, gateTo: 0, shutter: 0, lamp: 'none', lampFor: 0, given: 0, landed: 0, again: false,
});
const toward = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

/** Somebody asks for a note. If money is waiting in the slot, it is taken first. */
export function order(m: Machine, kind: Kind): Machine {
  if (m.want.length + m.running.length + (m.phase === 'fetch' ? m.pile.length : 0) >= FULL) return m;
  const next = { ...m, want: [...m.want, kind] };
  return m.phase === 'wait' || m.phase === 'out' ? take(next) : next;
}
export const take = (m: Machine): Machine => ((m.phase === 'wait' || m.phase === 'out') && m.bundle > 0.6 ? { ...m, phase: 'taken' } : m);

export function advance(from: Machine, dt: number, sticky: boolean): Machine {
  const m: Machine = { ...from, want: [...from.want], running: from.running.map((n) => ({ ...n })), pile: [...from.pile], bin: [...from.bin], lost: [...from.lost], stock: [...from.stock] };
  const busy = m.phase === 'fetch' && (m.want.length > 0 || m.running.length > 0);
  m.speed = toward(m.speed, m.phase === 'back' ? -SPEED : busy || m.phase === 'out' || m.phase === 'taken' ? SPEED : 0, 160 * dt);
  const go = m.speed * dt;
  m.run += go;

  // --- fetch
  if (m.phase === 'fetch') {
    for (const n of m.running) n.s += Math.max(0, go);
    // The next one starts when all others are far enough ahead: counted from the gate, where the ways meet.
    if (m.want.length && m.speed > SPEED * 0.6) {
      const kind = m.want[0];
      const ahead = (n: Note): number => way(kind, true).gate - (way(n.kind, true).gate - n.s);
      if (m.running.every((n) => ahead(n) >= PITCH)) {
        // Of two that stick together, the first try goes wrong and the next one works.
        const double = sticky && !m.again && !m.running.some((n) => n.double);
        m.running.push({ kind, double, s: 0, felt: 0, good: null });
        m.want.shift();
        m.again = false;
        m.stock[kind] -= double ? 2 : 1;
      }
    }
  }
  // --- measure: the small roller rides on whatever is below it
  let thick = 0;
  for (const n of m.running) {
    const w = way(n.kind, true);
    const off = n.s - w.feeler;
    if (Math.abs(off) < NOTE.high / 2) thick = n.double ? 2 : 1;
    if (Math.abs(off) < NOTE.high / 2) n.felt = Math.max(n.felt, m.feeler);
    // Half the note is enough to know, and its front has not yet come to the gate.
    if (off >= 0.4 && n.good === null) {
      n.good = n.felt < 1.5;
      Object.assign(m, { lamp: n.good ? 'good' : 'bad', lampFor: 0 });
      m.gateTo = n.good ? 0 : 1;
    }
  }
  m.feeler = toward(m.feeler, thick, 40 * dt);
  // The gate stays where it is until the next note has been judged.
  m.gate = toward(m.gate, m.gateTo, 20 * dt);
  if (m.lamp !== 'none' && (m.lampFor += dt) > 1.4) m.lamp = 'none';

  // --- arrive
  for (const n of [...m.running]) {
    if (n.good === null || n.s < way(n.kind, n.good).long) continue;
    m.running.splice(m.running.indexOf(n), 1);
    m.landed++;
    if (n.good) m.pile.push(n.kind);
    else {
      m.bin.push({ kind: n.kind, double: n.double });
      m.want.unshift(n.kind);
      m.again = true;
    }
  }
  // --- hand over
  m.waited += dt;
  if (busy || m.phase !== from.phase) m.waited = 0;
  if (m.phase === 'fetch' && !busy && m.pile.length && m.waited > 0.9) Object.assign(m, { phase: 'out', waited: 0 });
  else if (m.phase === 'out') {
    if (m.shutter > 0.8) m.bundle = toward(m.bundle, 1, Math.max(0, go) / (OUTSIDE - TRAY[0]));
    if (m.bundle === 1) Object.assign(m, { phase: 'wait', waited: 0 });
  } else if (m.phase === 'wait' && m.waited > WAIT) Object.assign(m, { phase: 'back', waited: 0 });
  else if (m.phase === 'back') {
    const long = m.bundle > 0 ? OUTSIDE - TRAY[0] : TRAY[0] - LOST[0];
    m.bundle = toward(m.bundle, -1, Math.max(0, -go) / long);
    if (m.bundle === -1) Object.assign(m, { phase: 'fetch', lost: [...m.lost, ...m.pile], pile: [], bundle: 0, waited: 0 });
  } else if (m.phase === 'taken') {
    m.bundle = toward(m.bundle, 2, dt / 0.6);
    if (m.bundle === 2) Object.assign(m, { phase: 'fetch', given: m.given + m.pile.reduce<number>((sum, k) => sum + WORTH[k], 0), pile: [], bundle: 0, waited: 0 });
  }
  const openTo = m.phase === 'out' || m.phase === 'wait' || m.phase === 'taken' || (m.phase === 'back' && m.bundle > 0.4) ? 1 : 0;
  m.shutter = toward(m.shutter, openTo, 3 * dt);
  return m;
}
export const still = (a: Machine, b: Machine): boolean =>
  a.speed === 0 && b.speed === 0 && a.phase === b.phase && a.shutter === b.shutter && a.feeler === b.feeler && a.bundle === b.bundle && a.lamp === b.lamp && a.gate === b.gate && !b.want.length && !b.running.length;
/** All notes there are: nothing gets lost on the way. */
export const count = (m: Machine): number =>
  m.stock[0] + m.stock[1] + m.stock[2] + m.running.reduce((n, r) => n + (r.double ? 2 : 1), 0) + m.pile.length + m.lost.length + m.bin.reduce((n, b) => n + (b.double ? 2 : 1), 0);
