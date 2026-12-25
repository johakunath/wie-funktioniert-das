import type { Vector3 } from 'three';
import type { P3 } from '../../engine/kit';
import { clamp, mix } from '../../engine/opening';
import { Course, Water, bends } from '../../engine/warmfloor';

/**
 * Gas heating with a radiator. One unit is one centimetre, the floor of the room is at 18.5.
 * The boiler hangs on the back wall on the left (+x), the radiator stands under the window on the right.
 * Temperatures in degrees Celsius, power in watts.
 */
export const ROOM = { x0: -108, x1: 108, z0: -24, z1: 60, floor: 18.5 };
export const COIL = { x: 84, z: 42, r: 9, low: 121, high: 146, turns: 5.5 };
export const PUMP: P3 = [66, 103, 42];

/** Radiator: a wide pipe on top, one below, and twelve narrow ones between them. Radii of the water, `wall` is the steel. */
export const RAD = { x: -23.5, gap: 5.8, many: 12, low: 28, high: 66, z: 50, tube: 1.2, head: 1.6, wall: 0.5 };
export const tubeX = (i: number): number => RAD.x - i * RAD.gap;
const NARROW = 1.02; // radius of the water in the pipes

/** Valve at the radiator: water comes from below into a small chamber and leaves through a hole in its right side (-x). */
export const VALVE = { x: -9, y: 66, z: 50, seat: -12.4, front: -1.5, stop: 2.5 };

// --- the way of the water from the radiator through the boiler and back to the radiator -----------------------------------------------------------------------
const corners: P3[] = [];
for (let i = 0; i <= 200; i++) {
  // From the right side of the coil, cold water at the bottom, warm water at the top.
  const a = Math.PI + (i / 200) * COIL.turns * 2 * Math.PI;
  corners.push([COIL.x + COIL.r * Math.cos(a), COIL.low + ((COIL.high - COIL.low) * i) / 200, COIL.z + COIL.r * Math.sin(a)]);
}
export const SUPPLY: P3[] = bends([[93, COIL.high, COIL.z], [101, COIL.high - 1, COIL.z], [101, 90, COIL.z], [101, 76, 57], [101, 32, 57], [VALVE.x, 32, 57], [VALVE.x, 40, VALVE.z], [VALVE.x, VALVE.y, VALVE.z], [RAD.x, RAD.high, RAD.z]], 4);
export const RETURN: P3[] = bends([[RAD.x, RAD.low, RAD.z], [-14, RAD.low, RAD.z], [-9, 25, 51.5], [62, 25, 51.5], [62, 84, 51.5], [62, 92, COIL.z], [62, 103, COIL.z], [PUMP[0], 103, COIL.z], [71, 103, COIL.z], [71, COIL.low - 1, COIL.z], [75, COIL.low, COIL.z]], 3.4);
export const course = new Course([...corners, ...SUPPLY.slice(1), ...RETURN]);
/** Where the parts of the way begin. Between `inlet` and `outlet` the water is in the radiator, not in a pipe. */
export const PLACE = {
  coil: course.near([COIL.x + COIL.r, COIL.high, COIL.z], 200, 420),
  valve: course.near([VALVE.x, VALVE.y, VALVE.z]),
  inlet: course.near([RAD.x, RAD.high, RAD.z]),
  outlet: course.near([RAD.x, RAD.low, RAD.z]),
  pump: course.near(PUMP),
};

// --- through the radiator ------------------------------------------------------------------------------------------------------------------------------------------
/** How much of the water goes through each of the narrow pipes. With air on top it all falls down the first one. */
export const shareOf = (tube: number, air: number): number => mix(1 / RAD.many, tube ? 0 : 1, clamp(air * 2));
/** How fast it moves there, when it moves with 1 in the pipes: in the head between two tubes, in a tube. */
export const pace = {
  head: (after: number, air = 0): number => {
    let rest = 0;
    for (let i = after + 1; i < RAD.many; i++) rest += shareOf(i, air);
    return rest * (NARROW / RAD.head) ** 2;
  },
  tube: (i: number, air = 0): number => shareOf(i, air) * (NARROW / RAD.tube) ** 2,
};
/** The tube through which the drop falls, and its way as [point, how long the water needs, counted as way in the pipes]. */
export const FALL = 4;
const steps: [P3, number][] = [[[tubeX(0), RAD.high, RAD.z], 0]];
for (let i = 1; i <= FALL; i++) steps.push([[tubeX(i), RAD.high, RAD.z], RAD.gap / pace.head(i - 1)]);
steps.push([[tubeX(FALL), RAD.low, RAD.z], (RAD.high - RAD.low) / pace.tube(FALL)]);
for (let i = FALL - 1; i >= 0; i--) steps.push([[tubeX(i), RAD.low, RAD.z], RAD.gap / pace.head(i)]);
export const INSIDE = steps.reduce((n, [, by]) => n + by, 0);
/** How far the water has moved in a tube, and in the head between two tubes, when `h` tells how much went through. */
export const movedIn = {
  tube: (h: House, i: number): number => (i ? h.others : h.first) * (NARROW / RAD.tube) ** 2,
  head: (h: House, after: number): number => h.others * (RAD.many - 1 - after) * (NARROW / RAD.head) ** 2,
};
export function inRadiator(way: number): P3 {
  let left = clamp(way, 0, INSIDE);
  for (let i = 1; i < steps.length; i++) {
    const [[to, by], [from]] = [steps[i], steps[i - 1]];
    if (left <= by) return [0, 1, 2].map((k) => mix(from[k], to[k], left / by)) as P3;
    left -= by;
  }
  return steps[steps.length - 1][0];
}
/** Place on the whole way round, counted as way in the pipes from the bottom of the coil. */
export function spot(way: number, out: Vector3): Vector3 {
  if (way < PLACE.inlet) return course.at(way, out);
  if (way < PLACE.inlet + INSIDE) return out.set(...inRadiator(way - PLACE.inlet));
  return course.at(PLACE.outlet + way - PLACE.inlet - INSIDE, out);
}

// --- warmth ----------------------------------------------------------------------------------------------------------------------------------------------------------
/** Everything runs twelve times faster than in a real room. */
export const RUSH = 12;
export const FLOW = 10; // centimetres a second in the pipe
export const HOLDS = 5.6; // one centimetre of water in the pipe, joules per degree
export const CELLS = 12; // pieces of one narrow pipe, from top to bottom; before them the piece of the head, behind them that of the foot
const ROWS = CELLS + 2;
export const CELL = { tube: (((RAD.high - RAD.low) / CELLS) * HOLDS * RAD.tube ** 2) / NARROW ** 2, head: (RAD.gap * HOLDS * RAD.head ** 2) / NARROW ** 2 };
/** Watts per degree from the radiator into the room. */
const GIVES = { tube: 0.15, head: 0.29 };
export const AIR = 16000;
/** With the heating off there is only waiting, so time runs faster still. */
export const WAITING = 60;
/** Watts per degree that go out through walls and closed window, and more when it is open. */
export const LEAK = { shut: 14, open: 80 };
export const OUTSIDE = -3;
export const COLD = 13; // other rooms keep this one from getting colder
export const MOST = 1500;
export const LEAST = 0.12;
/** The boiler makes the water this warm. Water that stands still beside the flame: it goes out and comes back. */
export const WISH = 60;
export const HOT = { off: 80, on: 62 };
export const wishOf = (knob: number): number => 12 + 12 * knob;
/** The liquid in the thermostat gets longer by this for each degree (centimetres), and the hole is open this far at most. */
export const SWELL = 0.25;
export const OPEN = 0.5;
export const long = (room: number): number => 4 + SWELL * (room - 8);
/** What holds the liquid at its other end. The knob moves it. */
export const stopAt = (knob: number): number => VALVE.stop + SWELL * (wishOf(knob) - 7.5);
/** Gap between the hole and the plate that closes it. */
export const gapOf = (knob: number, room: number): number => clamp(stopAt(knob) - long(room) - VALVE.front, 0, OPEN);

export class Radiator {
  readonly warm = new Float32Array(RAD.many * ROWS).fill(COLD);
  private readonly next = new Float32Array(RAD.many * ROWS);
  at(tube: number, row: number): number {
    return this.warm[tube * ROWS + row];
  }
  /** Temperature in a tube at a height, between two pieces. */
  tube(tube: number, y: number): number {
    const f = clamp((RAD.high - y) / (RAD.high - RAD.low)) * CELLS + 0.5;
    const i = Math.min(CELLS, Math.floor(f));
    return mix(this.at(tube, i), this.at(tube, i + 1), f - i);
  }
  get out(): number {
    return this.at(0, ROWS - 1);
  }
  mean(): number {
    return this.warm.reduce((n, t) => n + t, 0) / this.warm.length;
  }
  stored(): number {
    return this.warm.reduce((n, t, i) => n + (t - COLD) * (i % ROWS === 0 || i % ROWS === ROWS - 1 ? CELL.head : CELL.tube), 0);
  }
  /** Water flows in with `flow` watts per degree. Gives back what the room gets, in watts. */
  step(dt: number, flow: number, enters: number, room: number, air: number): number {
    const { warm, next } = this;
    let given = 0;
    let rest = 1;
    for (let c = 0; c < RAD.many; c++) {
      const share = shareOf(c, air);
      const beyond = rest - share;
      for (let r = 0; r < ROWS; r++) {
        const i = c * ROWS + r;
        const t = warm[i];
        const end = r === 0 || r === ROWS - 1;
        let gain = 0;
        if (r === 0) gain = flow * rest * ((c ? warm[i - ROWS] : enters) - t);
        else gain = flow * share * (warm[i - 1] - t);
        if (r === ROWS - 1 && c < RAD.many - 1) gain += flow * beyond * (warm[i + ROWS] - t);
        const away = (end ? GIVES.head : GIVES.tube) * (t - room);
        given += away;
        next[i] = t + ((gain - away) * dt) / (end ? CELL.head : CELL.tube);
      }
      rest = beyond;
    }
    warm.set(next);
    return given;
  }
}

export class House {
  readonly water = new Water(course.long, 3.4, COLD);
  readonly radiator = new Radiator();
  room = COLD;
  /** Where the knob of the thermostat stands, 0 to 1. At 0 the heating is off. */
  knob = 0;
  window = false;
  /** Somebody forgot to let the air out of the radiator. */
  airy = false;
  /** How much air is on top of the water, 0 to 1. */
  air = 0;
  /** How far the hole in the valve is open, 0 to 1. */
  valve = 0;
  flame = 0;
  /** The flame has gone out because the water beside it was too hot. */
  tripped = false;
  speed = 0;
  /** Way of the water in the pipes, turns of the pump, gas that has been burnt (joules), warmth the radiator gives (watts). */
  way = 0;
  /** The share of that way that went through the first narrow pipe, and through each of the others. */
  first = 0;
  others = 0;
  spin = 0;
  /** How far the air of the room has drifted round. */
  wind = 0;
  burnt = 0;
  power = 0;
  /** Warmth that has gone from the pipes into other rooms and through the walls. */
  lost = 0;
  sash = 0;
  time = 0;

  copy(): House {
    const h = new House();
    h.water.warm.set(this.water.warm);
    h.water.gone = this.water.gone;
    h.radiator.warm.set(this.radiator.warm);
    const { room, knob, window, airy, air, valve, flame, tripped, speed, way, first, others, spin, wind, burnt, power, lost, sash, time } = this;
    return Object.assign(h, { room, knob, window, airy, air, valve, flame, tripped, speed, way, first, others, spin, wind, burnt, power, lost, sash, time });
  }
  get on(): boolean {
    return this.knob > 0.02;
  }
  /** Everything is cold and stands still: nothing happens any more. */
  get idle(): boolean {
    return !this.on && this.speed === 0 && this.flame === 0 && this.sash === (this.window ? 1 : 0) && this.air === (this.airy ? 1 : 0)
      && this.room < COLD + 0.1 && this.radiator.mean() < COLD + 0.1 && Math.max(...this.water.warm) < COLD + 2;
  }
  /** Warmth in the pipes, in joules. What lies in the radiator is counted there. */
  stored(): number {
    return this.water.warm.reduce((n, t, i) => {
      const s = this.water.place(i);
      return n + (s > PLACE.inlet && s < PLACE.outlet ? 0 : (t - COLD) * HOLDS * this.water.size);
    }, 0);
  }
  /** Height of the water in the radiator. */
  get level(): number {
    return mix(RAD.high + RAD.head, 47, this.air);
  }
  step(real: number): void {
    const ease = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
    this.time += real;
    this.sash = ease(this.sash, this.window ? 1 : 0, real / 0.9);
    this.air = ease(this.air, this.airy ? 1 : 0, real / 3);
    this.speed = ease(this.speed, this.on ? 1 : 0, real / 0.8);
    this.valve = ease(this.valve, gapOf(this.knob, this.room) / OPEN, real / 0.6);
    const run = this.speed * this.valve * FLOW;
    // The boiler warms the water to always the same temperature: the cooler it comes back and the more of it, the bigger the flame.
    const { water, radiator } = this;
    const hottest = water.at(PLACE.coil - 6);
    if (hottest > HOT.off) this.tripped = true;
    if (hottest < HOT.on) this.tripped = false;
    const need = this.on && !this.tripped ? (run * HOLDS * (WISH - water.at(1)) + 14 * (WISH - hottest)) / MOST : 0;
    const aim = need < (this.flame > 0 ? 0.02 : 0.06) ? 0 : clamp(need, LEAST, 1);
    this.flame = ease(this.flame, aim, real / (aim < this.flame && aim === 0 ? 0.25 : 0.9));
    // Small steps, so that warmth never overshoots.
    const parts = Math.max(1, Math.ceil(real * 60 - 0.01));
    const dt = (real / parts) * (this.on || this.speed || this.flame ? RUSH : WAITING);
    this.spin += this.speed * FLOW * dt * parts;
    this.wind += real * clamp(this.power / 700);
    for (let k = 0; k < parts; k++) {
      this.way += run * dt;
      this.first += run * dt * shareOf(0, this.air);
      this.others += run * dt * shareOf(1, this.air);
      this.burnt += this.flame * MOST * dt;
      const enters = water.at(PLACE.inlet - water.size); // one piece further back, where none of its neighbours is inside yet
      water.move(run * dt);
      let inFire = 0;
      for (let i = 0; i < water.warm.length; i++) if (water.place(i) < PLACE.coil) inFire++;
      for (let i = 0; i < water.warm.length; i++) {
        const s = water.place(i);
        const all = HOLDS * water.size;
        if (s > PLACE.inlet && s < PLACE.outlet) {
          water.warm[i] = radiator.out;
          continue;
        }
        const away = (s < PLACE.coil ? 0.01 : 0.005) * water.size * (water.warm[i] - this.room);
        water.warm[i] += ((s < PLACE.coil ? (this.flame * MOST) / inFire : 0) - away) * (dt / all);
        this.lost += away * dt;
      }
      this.power = radiator.step(dt, run * HOLDS, enters, this.room, this.air);
      const leak = mix(LEAK.shut, LEAK.open, this.sash);
      const lost = this.room > COLD ? leak * (this.room - OUTSIDE) : 0;
      const before = this.room;
      this.room = Math.max(COLD, before + ((this.power - lost) * dt) / AIR);
      this.lost += this.power * dt - (this.room - before) * AIR;
    }
  }
}
