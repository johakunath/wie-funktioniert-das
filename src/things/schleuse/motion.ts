import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/** Small canal lock. Metres and seconds. u runs uphill along the canal, y upwards. */
export const G = 9.81;
export const [START, END] = [-9.5, 20.5];
/** Height of the water below and above. */
export const [LOW, HIGH] = [1.7, 4.4];
export const LIFT = HIGH - LOW;
/** The bottom of the upper canal lies as high as a room. Here the chamber ends. */
export const STEP = 2.7;
export const EDGE = 10.6;
export const HALF = 2;
/** Hinges of the two pairs of gates, and how far the closed gates point against the water. */
export const GATES = [0, 11] as const;
export const MITRE = (18 * Math.PI) / 180;
export const LEAF = HALF / Math.cos(MITRE);
export const POINT = HALF * Math.tan(MITRE);
export const CHAMBER = 2 * HALF * EDGE;

/** Tunnel under the chamber. Two sluices close it, four openings lead up into the chamber. */
export const TUNNEL = { top: -0.3, floor: -1, wide: 1.4 };
export const SLUICES = { out: -0.7, in: 13.8 } as const;
export const MOUTHS = { out: [-2, -1.3], in: [14.5, 15.2] } as const;
export const PORTS = [2.9, 5.0, 7.1, 9.2];
const AREA = (TUNNEL.top - TUNNEL.floor) * TUNNEL.wide;
/** Edges and bends cost a part of the flow. */
const THROUGH = 0.62;
/** Water runs six times as fast as in reality: this is the part where one has to wait. */
export const HURRY = 6;
/** Volume that passes in a second when one level stands `head` metres above the other. */
export const flowAt = (head: number, open: number): number => THROUGH * AREA * open * Math.sqrt(2 * G * Math.max(0, head));

export const BOAT = { long: 6.2, wide: 2.7, draught: 0.7 };
const NOSE = BOAT.long / 2;
/** Middle of the boat: waiting below, in the chamber, waiting above. */
export const PLACES = [-5.6, 6.5, 16.9] as const;
export const placeAt = (slide: number): number => (slide < 0.5 ? mix(PLACES[0], PLACES[1], slide * 2) : mix(PLACES[1], PLACES[2], slide * 2 - 1));
export const slideAt = (u: number): number => (u < PLACES[1] ? (u - PLACES[0]) / (PLACES[1] - PLACES[0]) / 2 : 0.5 + (u - PLACES[1]) / (PLACES[2] - PLACES[1]) / 2);
const CRUISE = 1.8;

export interface Lock {
  /** Water in the chamber. */
  level: number;
  /** How far the gates are open, below and above. */
  gates: [number, number];
  /** How far the sluices are pulled up: out of the chamber, into the chamber. */
  out: number;
  in: number;
  boat: number;
  speed: number;
  /** Real volume that has run through, for what one sees moving. Not hurried. */
  filled: number;
  drained: number;
  /** Shaking of the gates when somebody wants to open them against the water. */
  jam: number;
  /** Experiment: 1 when all gates are gone. */
  gone: number;
}
export interface Wish {
  gates: [boolean, boolean];
  /** -1 lets water out, 1 lets water in. */
  lever: number;
  boat: number;
  gone: boolean;
}
export const fresh = (): Lock => ({ level: LOW, gates: [1, 0], out: 0, in: 0, boat: PLACES[0], speed: 0, filled: 0, drained: 0, jam: 0, gone: 0 });
export const wish = (): Wish => ({ gates: [true, false], lever: 0, boat: PLACES[0], gone: false });

export const even = (l: Lock, gate: 0 | 1): boolean => Math.abs(l.level - (gate ? HIGH : LOW)) < 0.01;
/** Push of the water against a closed pair of gates, in newtons. */
export function push(l: Lock, gate: 0 | 1): number {
  const [high, low] = gate ? [HIGH - STEP, Math.max(0, l.level - STEP)] : [l.level, LOW];
  return 0.5 * 1000 * G * (high * high - low * low) * 2 * HALF;
}
/** Is the boat between the open gates, so that they cannot close? */
export const inTheWay = (l: Lock, gate: 0 | 1): boolean => l.boat + NOSE > GATES[gate] - 0.15 && l.boat - NOSE < GATES[gate] + LEAF + 0.15;
/** The button: moves the pair of gates that has the same water on both sides. */
export function press(l: Lock, w: Wish): { lock: Lock; wish: Wish } {
  for (const gate of [0, 1] as const) if (even(l, gate) && !w.gone) {
    if (w.gates[gate] && inTheWay(l, gate)) return { lock: l, wish: w };
    const gates: [boolean, boolean] = [false, false];
    gates[gate] = !w.gates[gate];
    return { lock: l, wish: { ...w, gates } };
  }
  return { lock: { ...l, jam: 1 }, wish: w };
}

/** Water over a step without a gate: at the edge two thirds of the depth are left. */
export const CREST = ((HIGH - STEP) * 2) / 3;
export const SPILL = Math.sqrt(G * CREST);
/** The jet behind the edge falls like a stone that was thrown. */
export const fallAt = (t: number, y = 0): P2 => [EDGE - SPILL * t, STEP + y - 0.5 * G * t * t];
/** Height of the running water in the chamber while the gates are missing. */
export const RAPID = LOW + 0.22;

const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));
export const TICK = 1 / 60;
export function step(l: Lock, w: Wish, dt: number): Lock {
  const n = Math.max(1, Math.round(dt / TICK));
  for (let i = 0; i < n; i++) l = tick(l, w, dt / n);
  return l;
}
function tick(l: Lock, w: Wish, dt: number): Lock {
  // The gates come back shut, when the water has settled again and no boat lies in between.
  const free = l.level === LOW && l.gates[0] + l.gates[1] === 0 && !inTheWay(l, 0) && !inTheWay(l, 1);
  const gone = w.gone || free ? follow(l.gone, w.gone ? 1 : 0, dt / 1.2) : l.gone;
  const loose = gone > 0;
  // Before water may run, both gates have to be shut. The boat has to be out of their way.
  const running = !loose && Math.abs(w.lever) > 0.08;
  const gates = ([0, 1] as const).map((g): number => {
    const want = w.gates[g] && !running && !(l.out > 0 || l.in > 0);
    if (want ? !even(l, g) : inTheWay(l, g)) return l.gates[g];
    return follow(l.gates[g], want ? 1 : 0, dt / 3);
  }) as [number, number];
  const shut = !loose && gates[0] === 0 && gates[1] === 0;
  const up = follow(l.in, shut ? Math.max(0, w.lever) : 0, dt / 0.7);
  const down = follow(l.out, shut ? Math.max(0, -w.lever) : 0, dt / 0.7);
  let { level, filled, drained } = l;
  // Nothing falls while the boat still lies half over the step.
  const stuck = l.boat <= GATES[1] && l.boat + NOSE > EDGE - 0.1;
  if (loose) {
    if (!stuck || level < STEP) level = mix(level, w.gone ? RAPID : LOW, 1 - Math.exp(-dt * 1.6));
    if (gone === 1) gates[0] = gates[1] = 0;
    if (!w.gone && Math.abs(level - LOW) < 0.004) level = LOW;
  } else {
    const [a, b] = [flowAt(HIGH - level, up), flowAt(level - LOW, down)];
    filled += a * dt;
    drained += b * dt;
    level += Math.min(HIGH - level, (a * dt * HURRY) / CHAMBER) - Math.min(level - LOW, (b * dt * HURRY) / CHAMBER);
    // The very last bit: the outflow gets endlessly slow only in the calculation.
    if (up > 0 && HIGH - level < 0.004) level = HIGH;
    if (down > 0 && level - LOW < 0.004) level = LOW;
    if (gates[0] > 0) level = LOW;
    if (gates[1] > 0) level = HIGH;
  }

  // The boat goes as far as open gates let it.
  let goal = w.boat;
  if (gone === 1) goal = l.boat > GATES[1] ? Math.max(l.boat, GATES[1] + LEAF + NOSE + 0.2) : Math.min(goal, PLACES[0] + 1.6);
  else {
    // While the gates vanish or come back a boat between them moves aside, or they could never return.
    const [lower, upper] = gates.map((g) => g === 1 && !loose);
    if (l.boat < 0) goal = Math.min(goal, lower ? 99 : GATES[0] - NOSE - 0.6);
    else if (l.boat < GATES[1]) goal = clamp(goal, lower ? -99 : GATES[0] + LEAF + NOSE + 0.2, upper ? 99 : PLACES[1]);
    else goal = Math.max(goal, upper ? -99 : GATES[1] + LEAF + NOSE + 0.2);
    // Not under way while the water moves.
    if (up > 0 || down > 0) goal = l.boat;
  }
  const away = goal - l.boat;
  const top = loose ? 3 : CRUISE;
  const wanted = Math.sign(away) * Math.min(top, Math.sqrt(2 * 0.7 * Math.abs(away)));
  const speed = Math.abs(away) < 0.004 && Math.abs(l.speed) < 0.1 ? 0 : follow(l.speed, wanted, dt * (loose ? 3 : 1.1));
  const boat = speed === 0 ? (Math.abs(away) < 0.004 ? goal : l.boat) : l.boat + speed * dt;
  return { level, gates, out: down, in: up, boat, speed, filled, drained, jam: follow(l.jam, 0, dt / 0.9), gone };
}
/** Height of the water under the boat. */
export function under(l: Lock): number {
  if (l.boat > GATES[1] - 0.5) return HIGH;
  const inside = smooth(GATES[0] - NOSE, GATES[0] + NOSE, l.boat);
  return mix(LOW, l.level, inside);
}
export const calm = (l: Lock, w: Wish): boolean => {
  const next = tick(l, w, TICK);
  return l.gone === 0 && !w.gone && l.speed === 0 && next.boat === l.boat && next.level === l.level && next.jam === l.jam && next.gone === l.gone
    && next.in === l.in && next.out === l.out && next.gates[0] === l.gates[0] && next.gates[1] === l.gates[1];
};

// --- the way of the water ----------------------------------------------------------------------------------------------------------
const MID = (TUNNEL.top + TUNNEL.floor) / 2;
const middle = ([a, b]: readonly [number, number]): number => (a + b) / 2;
/** From the upper canal through the tunnel up into the chamber at one of the openings, and from there out below. */
export const wayIn = (port: number): P2[] => [[middle(MOUTHS.in) + 0.5, STEP + 0.8], [middle(MOUTHS.in), STEP + 0.1], [middle(MOUTHS.in), 0], [middle(MOUTHS.in) - 0.15, MID + 0.1], [SLUICES.in, MID], [PORTS[port] + 0.3, MID], [PORTS[port], MID + 0.25], [PORTS[port], 0], [PORTS[port], 0.9]];
export const wayOut = (port: number): P2[] => [[PORTS[port], 0.9], [PORTS[port], 0], [PORTS[port], MID + 0.25], [PORTS[port] - 0.3, MID], [SLUICES.out, MID], [middle(MOUTHS.out) + 0.15, MID + 0.1], [middle(MOUTHS.out), -0.2], [middle(MOUTHS.out), 0.1], [middle(MOUTHS.out) - 0.5, 0.9]];
/** Speed in the tunnel for a volume: how far a drop has moved. */
export const moved = (volume: number): number => volume / AREA;
