import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

// Metres and seconds. The cab is at +x, the opening for the rubbish at -x. Angles from +x, counted towards +y.
const DEG = Math.PI / 180;
/** The body with the rubbish: from the tail to the front wall, and half its width. */
export const BODY = { back: -1.3, front: 1.24, floor: 1, roof: 2.55, half: 0.8 };
export const AREA = (BODY.roof - BODY.floor) * 2 * BODY.half;
/** Cubic metres in one container, loose, and how many times smaller the press makes it. */
export const BIN = 0.77;
export const SQUEEZE = 5;
/** How many containers have room in the hopper at once. */
export const ROOM = 2;
/** The carriage slides on two rails, the plate hangs from its lower end. */
export const RAIL = { low: [-2.55, 1.55] as P2, way: 1.1, angle: 50 * DEG };
export const DIR: P2 = [Math.cos(RAIL.angle), Math.sin(RAIL.angle)];
export const PLATE = { long: 0.95, open: 190 * DEG, shut: 290 * DEG };
/** The floor of the hopper lies just below the way of the plate's edge. */
export const GAP = 0.03;

export const along = ([x, y]: P2, s: number): P2 => [x + DIR[0] * s, y + DIR[1] * s];
/** The hinge between carriage and plate; `s` is how far the carriage has been pushed up. */
export const hinge = (s: number): P2 => along(RAIL.low, s);
export const edge = (s: number, turn: number, long = PLATE.long): P2 => {
  const [x, y] = hinge(s);
  return [x + long * Math.cos(turn), y + long * Math.sin(turn)];
};
/** Cylinder for the carriage: foot on the tail, head on the carriage. It pushes while the rubbish is pressed. */
export const LIFT = { foot: along(RAIL.low, -1.05), head: 0.35 };
/** Cylinder for the plate: foot on the carriage, head on a lever of the plate. */
export const SWING = { foot: 0.85, lever: 0.3, turn: -100 * DEG };
export const swingHead = (s: number, turn: number): P2 => edge(s, turn + SWING.turn, SWING.lever);
export const swingFoot = (s: number): P2 => hinge(s + SWING.foot);
const far = ([a, b]: P2, [c, d]: P2): number => Math.hypot(a - c, b - d);
export const swingLength = (turn: number): number => far(swingFoot(0), swingHead(0, turn));
export const liftLength = (s: number): number => far(LIFT.foot, hinge(s + LIFT.head));

/** One stroke of the press: open, down, shut, up. Seconds. */
export const STROKE = { open: 1.1, down: 1.7, shut: 2.1, up: 3.2 };
export const STROKES = STROKE.open + STROKE.down + STROKE.shut + STROKE.up;
const ease = (t: number): number => smooth(0, 1, t);
export interface Press {
  /** Carriage, metres up the rail. */
  s: number;
  turn: number;
}
/** Where carriage and plate are, `t` seconds after the start of a stroke. */
export function press(t: number): Press {
  const { open, down, shut, up } = STROKE;
  if (t <= 0 || t >= STROKES) return { s: RAIL.way, turn: PLATE.shut };
  if (t < open) return { s: RAIL.way, turn: mix(PLATE.shut, PLATE.open, ease(t / open)) };
  if (t < open + down) return { s: RAIL.way * (1 - ease((t - open) / down)), turn: PLATE.open };
  if (t < open + down + shut) return { s: 0, turn: mix(PLATE.open, PLATE.shut, ease((t - open - down) / shut)) };
  return { s: RAIL.way * ease((t - open - down - shut) / up), turn: PLATE.shut };
}
/**
 * One number for how far the plate has pushed the rubbish: first round the hinge (radians), then up the ramp (metres).
 * While the plate opens and goes down it touches nothing.
 */
export const PUSH = { from: PLATE.open, turn: PLATE.shut, to: PLATE.shut + RAIL.way };
export function pushed(t: number): number {
  const before = STROKE.open + STROKE.down;
  if (t <= before) return PUSH.from;
  const { s, turn } = press(t);
  return t < before + STROKE.shut ? turn : PLATE.shut + s;
}
/** A place in the way of the rubbish: `r` from the hinge, `w` counted like the plate. */
export function lane(r: number, w: number): P2 {
  if (w <= PLATE.shut) return edge(0, w, r);
  return edge(w - PLATE.shut, PLATE.shut, r);
}

/** The container turns about this axis, up and over the sill. */
export const PIVOT: P2 = [-3.55, 1.5];
export const TIPPED = 135 * DEG;
export const TIP = { up: 2.3, hold: 1.1, down: 2 };
export const TIPS = TIP.up + TIP.hold + TIP.down;
export const tipped = (t: number): number => {
  if (t <= 0 || t >= TIPS) return 0;
  if (t < TIP.up) return TIPPED * ease(t / TIP.up);
  return t < TIP.up + TIP.hold ? TIPPED : TIPPED * (1 - ease((t - TIP.up - TIP.hold) / TIP.down));
};

/** Unloading: tail up, push out, tail down. Seconds. */
export const EMPTY = { up: 2.2, push: 3.6, wait: 0.9, down: 2.2 };
export const EMPTIES = EMPTY.up + EMPTY.push + EMPTY.wait + EMPTY.down;
export const RAISED = 66 * DEG;
export const raised = (t: number): number => {
  if (t <= 0 || t >= EMPTIES) return 0;
  const shut = EMPTY.up + EMPTY.push + EMPTY.wait;
  return RAISED * (t < shut ? ease(t / EMPTY.up) : 1 - ease((t - shut) / EMPTY.down));
};

export interface Truck {
  /** Containers' worth of rubbish: in the body, in the hopper. */
  body: number;
  hopper: number;
  /** Seconds since the start of a stroke, a tip, an unloading; 0 is at rest. */
  press: number;
  tip: number;
  empty: number;
  /** How many containers have been tipped, and how many are in the body from this stroke. */
  tips: number;
  /** 0 pressed, 1 as loose as in the container. */
  loose: number;
  /** The plate has met something that does not give way, and goes back. */
  back: boolean;
  /** One more container is asked for; unloading is asked for. */
  wanted: boolean;
  dump: boolean;
}
export const START = 8;
export const parked = (): Truck => ({ body: START, hopper: 0, press: 0, tip: 0, empty: 0, tips: 0, loose: 0, back: false, wanted: false, dump: false });

/** Metres of the body that one container fills. */
export const thick = (loose: number): number => (BIN * mix(1 / SQUEEZE, 1, loose)) / AREA;
export const LONG = BODY.front - BODY.back;
export const MOST = Math.floor(LONG / thick(0));
/** Is there room for the rubbish in the hopper? */
export const fits = (s: Truck): boolean => (s.body + s.hopper) * thick(s.loose > 0 ? 1 : 0) <= LONG + 1e-9;
/** How far the last part of a stroke has pushed the rubbish into the body, 0 to 1. */
export const entered = (t: number): number => (t <= 0 ? 0 : smooth(PUSH.to - 0.45, PUSH.to, pushed(t)));
/** How far the push plate has pushed everything out, 0 to 1. */
export const out = (t: number): number => ease((t - EMPTY.up) / EMPTY.push);
/** Metres of the body that are full; the push plate stands right in front of it. */
export const filled = (s: Truck): number => Math.min(LONG, (s.body + s.hopper * entered(s.press)) * thick(s.loose));

export const busy = (s: Truck): boolean => s.press > 0 || s.tip > 0 || s.empty > 0 || s.wanted || s.dump;

/** What the driver asks for. Two things at once are not possible: the machine waits for the one before. */
export function order(s: Truck, what: 'tonne' | 'pressen' | 'leeren'): Truck {
  if (what === 'tonne' && s.tip === 0 && s.empty === 0) return { ...s, wanted: true };
  if (what === 'pressen' && s.press === 0 && s.empty === 0 && s.tip === 0) return { ...s, press: 1e-6 };
  if (what === 'leeren' && s.empty === 0) return { ...s, dump: true, wanted: false };
  return s;
}

/** So far the plate comes when the body is full and nothing gives way. */
const STUCK = STROKE.open + STROKE.down + 0.45 * STROKE.shut;

export function step(s: Truck, dt: number, unpressed: boolean): Truck {
  let { body, hopper, press: stroke, tip, empty, tips, back, wanted, dump } = s;
  const loose = clamp(s.loose + (unpressed ? dt / 1.6 : -dt / 1.6));
  const room = fits({ ...s, loose });
  if (stroke > 0) {
    if (stroke > STUCK && hopper > 0 && !room) back = true;
    stroke += back ? -1.3 * dt : dt;
    if (stroke <= 0) {
      stroke = 0;
      back = false;
    }
    if (stroke >= STROKES) {
      stroke = 0;
      body += hopper;
      hopper = 0;
    }
  }
  if (empty > 0) {
    empty += dt;
    if (empty >= EMPTIES) empty = body = hopper = 0;
  }
  if (tip > 0) {
    const before = tip;
    tip += dt;
    if (before < TIP.up + TIP.hold && tip >= TIP.up + TIP.hold) {
      hopper += 1;
      tips += 1;
    }
    if (tip >= TIPS) tip = 0;
  }
  if (tip === 0 && empty === 0 && stroke === 0) {
    const pressable = hopper > 0 && fits({ ...s, body, hopper, loose });
    if (wanted) {
      // A full hopper is pressed first. If that does not help, the lorry is full.
      if (hopper < ROOM) tip = 1e-6;
      else if (pressable) stroke = 1e-6;
      if (tip > 0 || !pressable) wanted = false;
    } else if (dump) {
      if (pressable) stroke = 1e-6;
      else {
        empty = 1e-6;
        dump = false;
      }
    }
  }
  return { body, hopper, press: stroke, tip, empty, tips, loose, back, wanted, dump };
}
export const calm = (s: Truck, unpressed: boolean): boolean => !busy(s) && s.loose === (unpressed ? 1 : 0);
