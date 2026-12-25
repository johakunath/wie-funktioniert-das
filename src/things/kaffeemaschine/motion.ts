import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/** Filter coffee machine. Centimetres, millilitres, seconds, joules, degrees Celsius. */

// --- where the water goes -----------------------------------------------------------------------------------------------------------------
/** Tank: inside width, depth, floor. The water in it stands exactly as high as its volume says. */
export const TANK = { x: [-13.6, -8.2] as P2, z: 4, floor: 8.5, most: 370 };
const TANK_AREA = (TANK.x[1] - TANK.x[0]) * 2 * TANK.z;
export const levelOf = (tank: number): number => TANK.floor + tank / TANK_AREA;
/** Middle of plate, jug and filter. */
export const JUG_X = 3.4;
export const PIPE_Y = 4.25;
export const BEND = 4.4;
const RISER = -6.3;
const SPOUT = 29.7;
export const VALVE = { x: -10.9, seat: 7.35, cage: 6.45 };

/** Corners rounded with a curve that starts `r` before and ends `r` behind them. */
function rounded(points: P3[], r: number): P3[] {
  const out: P3[] = [points[0]];
  const far = (a: P3, b: P3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const at = (a: P3, b: P3, t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const [p, q] = [at(b, a, Math.min(0.5, r / far(a, b))), at(b, c, Math.min(0.5, r / far(b, c)))];
    for (let k = 0; k <= 8; k++) out.push(at(at(p, b, k / 8), at(b, q, k / 8), k / 8));
  }
  return [...out, points[points.length - 1]];
}
const ARC: P3[] = Array.from({ length: 25 }, (_, i) => {
  const a = (Math.PI * i) / 24;
  return [JUG_X + BEND * Math.sin(a), PIPE_Y, BEND * Math.cos(a)];
});
const START: P3 = [-1.6, PIPE_Y, BEND];
const END: P3 = [-1.6, PIPE_Y, -BEND];
/** Line of the water from the floor of the tank to the shower above the filter. */
export const LINE: P3[] = [
  ...rounded([[VALVE.x, TANK.floor, 0], [VALVE.x, PIPE_Y, 0], [-8, PIPE_Y, 0.6], [-4.6, PIPE_Y, BEND], START], 1.8),
  ...ARC,
  ...rounded([END, [-4.4, PIPE_Y, -BEND], [RISER, PIPE_Y + 0.6, -0.8], [RISER, 8.4, 0], [RISER, SPOUT, 0], [JUG_X, SPOUT, 0], [JUG_X, 28.3, 0]], 1.8),
];
const FAR: number[] = [0];
for (let i = 1; i < LINE.length; i++) FAR.push(FAR[i - 1] + Math.hypot(...([0, 1, 2] as const).map((k) => LINE[i][k] - LINE[i - 1][k])));
export const LONG = FAR[FAR.length - 1];
const spotOf = (p: P3): number => FAR[LINE.indexOf(p)];
/** The heated part of the pipe, and the place where the big bubble is born. */
export const HOT: P2 = [spotOf(START) || FAR[LINE.findIndex((p) => p[0] === START[0] && p[2] === BEND)], FAR[LINE.findIndex((p) => p[0] === END[0] && p[2] === -BEND)]];
export const BIRTH = HOT[1] - 2;
/** Point on the line, `s` centimetres behind the tank. */
export function pointAt(s: number): P3 {
  const u = clamp(s, 0, LONG);
  let i = 1;
  while (i < FAR.length - 1 && FAR[i] < u) i++;
  const t = (u - FAR[i - 1]) / (FAR[i] - FAR[i - 1] || 1);
  const [a, b] = [LINE[i - 1], LINE[i]];
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
/** Where on the rising pipe a height is reached. */
const FOOT = FAR[LINE.findIndex((p, i) => FAR[i] > HOT[1] && p[1] > 8)];
export const riserAt = (y: number): number => {
  const low = pointAt(FOOT)[1];
  return y >= low ? FOOT + y - low : mix(HOT[1], FOOT, clamp((y - PIPE_Y) / (low - PIPE_Y)));
};
/** Bore of the pipe: 8 millimetres. Millilitres per centimetre. */
export const BORE = 0.4;
export const AREA = Math.PI * BORE ** 2;

// --- filter and jug ---------------------------------------------------------------------------------------------------------------------------
/** Paper filter: a cone that is cut off at the bottom. */
export const FILTER = { low: 18.6, high: 27.6, r: [2.2, 5.6] as P2 };
export const filterRadius = (y: number): number => mix(FILTER.r[0], FILTER.r[1], (y - FILTER.low) / (FILTER.high - FILTER.low));
const cone = (y: number): number => ((Math.PI * (y - FILTER.low)) / 3) * (filterRadius(y) ** 2 + filterRadius(y) * FILTER.r[0] + FILTER.r[0] ** 2);
export const FILTER_ROOM = cone(FILTER.high);
/** Height up to which `ml` fill the filter. */
export function filterLevel(ml: number): number {
  let [a, b] = [FILTER.low, FILTER.high];
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (cone(m) < ml) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** 25 grams of ground coffee: the room it takes, dry and wet, what is solid of it, the water it keeps. */
export const GROUNDS = { dry: 75, wet: 92, solid: 42, keeps: 50 };
/** Grams that dissolve out of it. */
export const TASTE = 5.5;
export const JUG = { floor: 5.75, r: 5.6, high: 9.6, most: 900 };
export const jugLevel = (ml: number): number => JUG.floor + ml / (Math.PI * JUG.r ** 2);

// --- heat -------------------------------------------------------------------------------------------------------------------------------------------
export const WATT = 1000;
/** Heating and waiting run three times as fast. How a bubble rises does not. */
export const HURRY = 3;
const COLD = 20;
/** Pipe with heating rod and plate: joules per degree, watts that go on to the water per degree of difference, watts lost per degree. */
const BLOCK = { store: 110, on: 26, away: 0.5 };
/** Joules for one millilitre: 75 degrees warmer, and four percent of it become steam. */
export const PER_ML = 4.19 * 75 + 0.04 * 2257;
const FIRST = AREA * (BIRTH - HOT[0]) * 4.19 * 75;
const SPARE = 1.3 * PER_ML * AREA * (riserAt(levelOf(TANK.most)) - BIRTH);
/** The thermostat switches off here and on again there. */
export const STAT: P2 = [150, 108];
const RUSH = 75; // centimetres per second

export interface Brew {
  /** Millilitres. */
  tank: number;
  basket: number;
  jug: number;
  /** Water in the pipe reaches from `tail` to `low`. Above the bubble there can be more, from `plug[0]` to `plug[1]`. */
  tail: number;
  low: number;
  plug: P2 | null;
  /** The bubble pushes. Otherwise the plug falls back. */
  push: boolean;
  speed: number;
  /** Joules that are stored in the water of the hot pipe, counted from "warm enough to boil". */
  heat: number;
  block: number;
  /** Thermostat closed: current can flow. */
  stat: boolean;
  clicks: number;
  /** Ball of the valve: 0 open, 1 pressed onto its seat. */
  ball: number;
  /** Grams: still in the powder, in the water of the filter, in the jug. */
  taste: number;
  juice: number;
  strong: number;
  /** Steam that has just come out at the top, or into the tank. */
  puff: number;
  burp: number;
  /** Warmth of the water in the tank, 0 to 1. */
  warm: number;
  /** Jug: centimetres it is pulled out. */
  out: number;
  /** What flows out of the filter, millilitres per second. */
  flow: number;
  /** Can with fresh water: 0 to 1 while it pours, and how much is still to come. */
  can: number;
  bring: number;
  /** New powder: 1 to 0, in the middle everything old is gone. */
  swap: number;
}
export interface Wish {
  on: boolean;
  /** Pull at the jug, 0 to 1. */
  jug: number;
  water: boolean;
  powder: boolean;
  /** Experiment: the ball is missing. */
  lost: boolean;
}
export const wish = (): Wish => ({ on: false, jug: 0, water: false, powder: false, lost: false });
export const fresh = (): Brew => ({
  tank: TANK.most, basket: 0, jug: 0, tail: 0, low: riserAt(levelOf(TANK.most)), plug: null, push: false, speed: 0,
  heat: -FIRST, block: COLD, stat: true, clicks: 0, ball: 0, taste: TASTE, juice: 0, strong: 0, puff: 0, burp: 0, warm: 0,
  out: 0, flow: 0, can: 0, bring: 0, swap: 0,
});

export const AWAY = 15;
export const inPipe = (b: Brew): number => AREA * (b.low - b.tail + (b.plug ? b.plug[1] - b.plug[0] : 0));
export const water = (b: Brew): number => b.tank + inPipe(b) + b.basket + b.jug;
export const heating = (b: Brew, w: Wish): boolean => w.on && b.stat && b.swap === 0;
/** The jug presses the drip stop open. */
export const dripOpen = (b: Brew): boolean => b.out < 1 && b.swap === 0;
export const free = (b: Brew): number => Math.max(0, b.basket - GROUNDS.keeps);
/** Grams of coffee in 100 millilitres. */
export const strength = (b: Brew): number => (b.jug > 1 ? (100 * b.strong) / b.jug : 0);
/** How hot the water is at a place in the pipe, 0 cold to 1 boiling. */
export function warmth(b: Brew, s: number): number {
  const hot = clamp(1 + b.heat / FIRST);
  if (s >= BIRTH) return hot;
  return hot * smooth(HOT[0] - 1.5, BIRTH, s) ** 0.7;
}

const wetPart = (b: Brew): number => clamp((Math.min(b.low, HOT[1]) - Math.max(b.tail, HOT[0])) / (HOT[1] - HOT[0]));
const TICK = 1 / 240;

export function step(from: Brew, w: Wish, dt: number): Brew {
  const b: Brew = { ...from, plug: from.plug && [...from.plug] };
  const n = Math.max(1, Math.round(dt / TICK));
  for (let i = 0; i < n; i++) move(b, w, dt / n);
  return b;
}

function move(b: Brew, w: Wish, dt: number): void {
  errands(b, w, dt);
  b.puff = Math.max(0, b.puff - dt * 1.4);
  b.burp = Math.max(0, b.burp - dt * 1.6);

  // Heat: into the pipe, from there into the water.
  const was = b.stat;
  if (b.block > STAT[0]) b.stat = false;
  if (b.block < STAT[1]) b.stat = true;
  if (was !== b.stat && w.on) b.clicks++;
  const inside = COLD + 80 * clamp(1 + b.heat / FIRST);
  // Water cannot get hotter than boiling. A little more heat hides in small bubbles.
  const over = b.tail < b.low && b.heat < SPARE ? Math.max(0, BLOCK.on * (b.block - inside)) * wetPart(b) : 0;
  b.block += (((heating(b, w) ? WATT : 0) - over - BLOCK.away * (b.block - COLD)) * HURRY * dt) / BLOCK.store;
  b.heat += over * HURRY * dt;
  // Switched off, the water slowly cools down again.
  if (!w.on) b.heat = Math.max(-FIRST, b.heat - 60 * HURRY * dt);

  if (b.plug) rise(b, w, dt);
  else settle(b, w, dt);
  drip(b, dt);
}

/** Water from the tank runs in until it stands equally high on both sides. */
/** How high the water stands on the side of the tank and in the riser. */
const levels = (b: Brew): [number, number] => [b.tank > 0 ? levelOf(b.tank) : pointAt(b.tail)[1], pointAt(b.low)[1]];
/** Nothing flows any more: equally high on both sides, nothing left, or held up by the ball. */
function still(b: Brew, w: Wish): boolean {
  const [left, right] = levels(b);
  return (b.tank === 0 && b.low <= b.tail) || Math.abs(left - right) < 0.02 || (right > left && !w.lost);
}
function settle(b: Brew, w: Wish, dt: number): void {
  if (b.swap > 0) return;
  if (b.tank > 0 && b.tail > 0) {
    // Fresh water after it had run dry.
    b.tank = Math.max(0, b.tank - AREA * b.tail);
    b.tail = 0;
  }
  const [left, right] = levels(b);
  let way = clamp(9 * (left - right), -45, 45) * dt;
  // Back into the tank it cannot go, the ball is in the way.
  if (way < 0 && !w.lost) way = 0;
  if (b.low < HOT[1] && b.tank > 0) way = 45 * dt;
  if (b.tank > 0) {
    way = Math.min(way, b.tank / AREA);
    b.tank -= AREA * way;
    b.low += way;
  } else if (b.low > b.tail) {
    b.tail += way;
    b.low += way;
  }
  b.ball = Math.max(0, b.ball - dt * 8);

  const birth = b.tank > 0 ? BIRTH : Math.max(b.tail, Math.min(BIRTH, b.low - 6));
  const need = AREA * (b.low - birth) * PER_ML;
  const quiet = Math.abs(way) < 3 * dt;
  if (quiet && b.low - birth > 0.3 && b.heat > need) {
    // What is left over becomes steam as well: the lower the tank, the more it hisses.
    b.heat -= need + 0.75 * (b.heat - need);
    b.plug = [birth, b.low];
    b.low = birth;
    [b.push, b.speed] = [true, 0];
    if (b.low - b.tail < 0.6 && b.tank === 0) b.low = b.tail; // the last drop goes along
  } else if (b.tank === 0 && b.low - b.tail < 0.3) b.tail = b.low = 0;
}

/** Steam takes a thousand times more room than water. The bubble pushes the water in front of it up the pipe. */
function rise(b: Brew, w: Wish, dt: number): void {
  const plug = b.plug!;
  if (b.push && !w.lost) {
    b.ball = Math.min(1, b.ball + dt * 14);
    b.speed += (RUSH - b.speed) * Math.min(1, 7 * dt);
    let way = b.speed * dt;
    plug[1] += way;
    if (plug[1] > LONG) {
      b.basket += AREA * Math.min(plug[1] - LONG, LONG - plug[0]);
      plug[1] = LONG;
    }
    way = Math.min(way, LONG - plug[0]);
    plug[0] += way;
    if (plug[0] >= LONG - 1e-6) [b.plug, b.push, b.puff] = [null, false, 1];
    return;
  }
  if (b.push) {
    // Without the ball the way back into the tank is easier.
    b.speed += (55 - b.speed) * Math.min(1, 7 * dt);
    const back = Math.min(b.low, b.speed * dt);
    b.low -= back;
    b.tank += AREA * back;
    const up = 26 * Math.exp(-(plug[0] - BIRTH) / 2.2) * dt;
    [plug[0], plug[1]] = [plug[0] + up, plug[1] + up];
    if (b.low <= 0) [b.push, b.burp, b.speed, b.warm] = [false, 1, 0, Math.min(1, b.warm + 0.05)];
    return;
  }
  // The bubble is gone. From below and from above the water closes up again.
  b.speed = Math.min(60, b.speed + 200 * dt);
  plug[0] -= b.speed * dt;
  plug[1] -= b.speed * dt;
  const way = Math.min(45 * dt, b.tank / AREA);
  b.low += way;
  b.tank -= AREA * way;
  if (plug[0] <= b.low) {
    b.low = plug[1] + (b.low - plug[0]);
    b.plug = null;
  }
}

/** Through powder and paper into the jug. */
function drip(b: Brew, dt: number): void {
  const spare = free(b);
  b.flow = dripOpen(b) && spare > 0 ? Math.min(spare / dt, 0.095 * spare + 0.35) : 0;
  const melt = b.taste * (b.basket > 5 ? 1 - Math.exp(-0.1 * dt) : 0);
  b.taste -= melt;
  b.juice += melt;
  if (!b.flow) return;
  const ml = b.flow * dt;
  const taken = (b.juice * ml) / b.basket;
  b.juice -= taken;
  b.strong += taken;
  b.basket -= ml;
  b.jug += ml;
}

/** What the hands do: pull at the jug, pour in water, change the powder. */
function errands(b: Brew, w: Wish, dt: number): void {
  const aim = AWAY * w.jug;
  b.out += clamp(aim - b.out, -60 * dt, 60 * dt);
  if (w.powder && b.swap === 0 && !b.plug && b.can === 0) b.swap = 1;
  if (b.swap > 0) {
    const next = Math.max(0, b.swap - dt / 2.6);
    if (b.swap > 0.5 && next <= 0.5) Object.assign(b, { basket: 0, juice: 0, taste: TASTE, jug: 0, strong: 0 });
    b.swap = next;
  }
  if (w.water && b.can === 0 && b.swap === 0) {
    b.bring = room(b);
    if (b.bring > 15) b.can = 1e-6;
  }
  if (b.can > 0) {
    b.can += dt / 3.4;
    if (b.can > POUR[0] && b.bring > 0) {
      const ml = Math.min(b.bring, (dt / 3.4 / (POUR[1] - POUR[0])) * TANK.most);
      b.bring -= ml;
      b.tank += ml;
      b.warm *= 1 - ml / Math.max(ml, b.tank);
    }
    if (b.can >= 1) [b.can, b.bring] = [0, 0];
  }
}
/** Part of the time in which the can is tilted. */
export const POUR: P2 = [0.36, 0.68];
/** So much fits in: into the tank, and later into the filter, even if somebody has taken the jug away. */
export const room = (b: Brew): number => Math.min(TANK.most - b.tank, FILTER_ROOM - GROUNDS.solid - 12 - b.basket - b.tank - inPipe(b), JUG.most - water(b));
/** The jug would run over: it has to be emptied first. */
export const brimful = (b: Brew): boolean => JUG.most - water(b) < 150;

export const calm = (b: Brew, w: Wish): boolean =>
  !b.plug && b.can === 0 && b.swap === 0 && b.puff === 0 && b.burp === 0 && !w.water && !w.powder && b.flow === 0 && (free(b) === 0 || !dripOpen(b)) &&
  Math.abs(b.out - AWAY * w.jug) < 1e-6 && b.ball === 0 && still(b, w);

// --- the ride ---------------------------------------------------------------------------------------------------------------------------------------
/** Pairs of [place on the ride, centimetres in the pipe]. */
export const STOPS: P2[] = [[0.08, 0], [0.17, 2.6], [0.27, HOT[0]], [0.42, BIRTH], [0.62, LONG]];
export function pipeAt(r: number): number {
  for (let i = 1; i < STOPS.length; i++) {
    const [[a, x], [b, y]] = [STOPS[i - 1], STOPS[i]];
    if (r <= b) return mix(x, y, clamp((r - a) / (b - a)));
  }
  return LONG;
}
export function rideAt(r: number): Brew {
  const d = pipeAt(r);
  const b: Brew = { ...fresh(), tank: 260, heat: 0, block: 130, basket: mix(120, 150, r), jug: mix(60, 130, r), taste: 3, juice: 1.6 };
  b.strong = b.jug * 0.016;
  b.low = riserAt(levelOf(b.tank));
  b.flow = 6;
  if (d > BIRTH && r < STOPS[STOPS.length - 1][0]) {
    // The drop is the last one above the bubble.
    b.plug = [d - 0.9, Math.min(LONG, b.low + d - BIRTH)];
    [b.low, b.ball, b.push] = [Math.min(BIRTH - 0.6, b.plug[0] - 0.05), 1, true];
  }
  return b;
}
