import type { P3 } from '../../engine/kit';
import { clamp } from '../../engine/opening';
import { Course, Water, WarmFloor } from '../../engine/warmfloor';

/**
 * Gas heating with a warm floor. One unit is one centimetre, the floor of the room is at 18.5.
 * The boiler hangs on the back wall on the left (+x). Temperatures in degrees Celsius, power in watts.
 */
export const FLOOR = { x0: -108, z0: -48, tile: 12, nx: 18, nz: 9, top: 18.5 };
export const PIPE = 12.6; // height of the pipe in the floor
export const ROWS = [42, 27, 12, -3, -18, -33];
export const [ROW_LEFT, ROW_RIGHT] = [84, -96];
export const COIL = { x: 84, z: 42, r: 9, low: 121, high: 146, turns: 5.5 };
export const PUMP: P3 = [66, 103, 42];
export const BAR = { supply: 53, back: 42, z: 52, zBack: 45 };

// --- the way of the water, once round -------------------------------------------------------------------------------------------------------------------
const corners: P3[] = [];
for (let i = 0; i <= 200; i++) {
  // From the right side of the coil, cold water at the bottom, warm water at the top.
  const a = Math.PI + (i / 200) * COIL.turns * 2 * Math.PI;
  corners.push([COIL.x + COIL.r * Math.cos(a), COIL.low + ((COIL.high - COIL.low) * i) / 200, COIL.z + COIL.r * Math.sin(a)]);
}
/** Quarter turns at the corners of a row of points. */
function rounded(points: P3[], r: number): P3[] {
  const out: P3[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p, a, b] = [points[i], points[i - 1], points[i + 1]];
    const to = (q: P3): P3 => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const t = Math.min(r, d * 0.5) / d;
      return [0, 1, 2].map((c) => p[c] + (q[c] - p[c]) * t) as P3;
    };
    const [from, end] = [to(a), to(b)];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      out.push([0, 1, 2].map((c) => (1 - t) ** 2 * from[c] + 2 * t * (1 - t) * p[c] + t * t * end[c]) as P3);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
export const SUPPLY: P3[] = rounded([[93, COIL.high, COIL.z], [101, COIL.high - 1, COIL.z], [101, 90, COIL.z], [101, 76, BAR.z], [101, BAR.supply, BAR.z], [86, BAR.supply, BAR.z], [86, PIPE, BAR.z]], 4);
const snake: P3[] = [[86, PIPE, BAR.z], [86, PIPE, ROWS[0]]];
ROWS.forEach((z, i) => snake.push(...((i % 2 ? [[ROW_RIGHT, PIPE, z], [ROW_LEFT, PIPE, z]] : [[i ? ROW_LEFT : 80, PIPE, z], [ROW_RIGHT, PIPE, z]]) as P3[])));
snake.push([98, PIPE, ROWS[5]], [98, PIPE, BAR.zBack]);
export const SNAKE: P3[] = rounded(snake, 7.4);
export const RETURN: P3[] = rounded([[98, PIPE, BAR.zBack], [98, BAR.back, BAR.zBack], [62, BAR.back, BAR.zBack], [62, 84, BAR.zBack], [62, 92, COIL.z], [62, 103, COIL.z], [PUMP[0], 103, COIL.z], [71, 103, COIL.z], [71, COIL.low - 1, COIL.z], [75, COIL.low, COIL.z]], 3.4);
export const course = new Course([...corners, ...SUPPLY.slice(1), ...SNAKE.slice(1), ...RETURN.slice(1)]);
/** Where the parts of the way begin: coil, supply, floor, return, pump. */
export const PLACE = {
  coil: course.near([COIL.x + COIL.r, COIL.high, COIL.z], 200, 420),
  floor: course.near([86, PIPE, ROWS[0] + 6]),
  back: course.near([98, PIPE + 6, BAR.zBack]),
  pump: course.near(PUMP),
};

// --- warmth ----------------------------------------------------------------------------------------------------------------------------------------------------
/** The water runs twelve times faster than in a real floor, and the floor holds twenty times less warmth. */
export const RUSH = 12;
export const FLOW = 10; // centimetres a second in the pipe
export const HOLDS = 5.6; // one centimetre of water, joules per degree
const TOUCH = 0.075; // from a centimetre of pipe into the floor, watts per degree
export const TILE = 1728 / 20;
const CREEP = 0.084;
const UP = 0.144;
export const AIR = 6000;
/** With the heating off there is only waiting, so time runs faster still. */
export const WAITING = 60;
/** Watts per degree that go out through walls and closed window, and more when it is open. */
export const LEAK = { shut: 5, open: 26 };
export const OUTSIDE = -3;
export const COLD = 13; // other rooms keep this one from getting colder
export const MOST = 800;
export const LEAST = 0.15;
/** Never warmer than this into the floor. Water that stands still beside the flame: it goes out and comes back. */
export const LIMIT = 42;
export const HOT = { off: 58, on: 44 };
export const wishOf = (knob: number): number => 12 + 12 * knob;

/** For every centimetre of the way: the tiles above it. */
const above = ((floor: WarmFloor) => course.points.map((p) => floor.round(p[0], p[2])))(new WarmFloor(FLOOR.x0, FLOOR.z0, FLOOR.tile, FLOOR.nx, FLOOR.nz, COLD));

export class House {
  readonly water = new Water(course.long, 3.4, COLD);
  readonly floor = new WarmFloor(FLOOR.x0, FLOOR.z0, FLOOR.tile, FLOOR.nx, FLOOR.nz, COLD);
  room = COLD;
  /** Where the knob stands, 0 to 1. At 0 the heating is off. */
  knob = 0;
  window = false;
  /** Pump may run. In the experiment it may not. */
  pump = true;
  flame = 0;
  /** The flame has gone out because the water beside it was too hot. */
  tripped = false;
  speed = 0;
  /** Way of the water, and how much gas has been burnt, in joules. */
  way = 0;
  burnt = 0;
  /** Warmth that has gone from the pipes into other rooms and through the walls. */
  lost = 0;
  sash = 0;
  time = 0;

  copy(): House {
    const h = new House();
    h.water.warm.set(this.water.warm);
    h.water.gone = this.water.gone;
    h.floor.warm.set(this.floor.warm);
    const { room, knob, window, pump, flame, tripped, speed, way, burnt, lost, sash, time } = this;
    return Object.assign(h, { room, knob, window, pump, flame, tripped, speed, way, burnt, lost, sash, time });
  }
  get on(): boolean {
    return this.knob > 0.02;
  }
  /** Everything is cold and stands still: nothing happens any more. */
  get idle(): boolean {
    return !this.on && this.speed === 0 && this.flame === 0 && this.sash === (this.window ? 1 : 0) && this.room < COLD + 0.1 && this.floor.mean() < COLD + 0.1;
  }
  coil(): number {
    let [sum, n] = [0, 0];
    for (let s = PLACE.coil * 0.5; s < PLACE.coil; s += 8) [sum, n] = [sum + this.water.at(s), n + 1];
    return sum / n;
  }
  step(real: number): void {
    const ease = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
    this.time += real;
    this.sash = ease(this.sash, this.window ? 1 : 0, real / 0.9);
    this.speed = ease(this.speed, this.on && this.pump ? 1 : 0, real / 0.8);
    // How much warmth is needed: what goes out at this wish, and more as long as the room is colder than that.
    const hot = this.coil();
    if (hot > HOT.off) this.tripped = true;
    if (hot < HOT.on) this.tripped = false;
    const need = this.on && !this.tripped ? (LEAK.shut * (wishOf(this.knob) - OUTSIDE) + 170 * (wishOf(this.knob) - this.room)) / MOST : 0;
    const eased = need * (1 - this.speed + this.speed * clamp((LIMIT - hot) / 7));
    const aim = eased < LEAST * 0.6 ? 0 : clamp(eased, LEAST, 1);
    this.flame = ease(this.flame, aim, real / (aim < this.flame && aim === 0 ? 0.25 : 0.9));
    // Small steps, so that warmth never overshoots.
    const parts = Math.max(1, Math.ceil(real * 60 - 0.01));
    const dt = (real / parts) * (this.on || this.speed || this.flame ? RUSH : WAITING);
    const { water, floor } = this;
    for (let k = 0; k < parts; k++) {
      this.way += this.speed * FLOW * dt;
      this.burnt += this.flame * MOST * dt;
      water.move(this.speed * FLOW * dt);
      let inFire = 0;
      for (let i = 0; i < water.warm.length; i++) if (water.place(i) < PLACE.coil) inFire++;
      for (let i = 0; i < water.warm.length; i++) {
        const s = water.place(i);
        const all = HOLDS * water.size;
        const away = (s < PLACE.coil ? 0.012 : s > PLACE.floor && s < PLACE.back ? 0 : 0.004) * water.size * (water.warm[i] - this.room);
        water.warm[i] -= (away * dt) / all;
        this.lost += away * dt;
        if (s < PLACE.coil) water.warm[i] += ((this.flame * MOST) / inFire) * (dt / all);
        else if (s > PLACE.floor && s < PLACE.back) {
          const near = above[Math.floor((s / course.long) * above.length)];
          let given = 0;
          for (let q = 0; q < 8; q += 2) {
            const flow = TOUCH * water.size * near[q + 1] * (water.warm[i] - floor.warm[near[q]]);
            given += flow;
            floor.warm[near[q]] += (flow * dt) / TILE;
          }
          water.warm[i] -= (given * dt) / all;
        }
      }
      const given = floor.step(dt, this.room, TILE, CREEP, UP);
      const leak = LEAK.shut + (LEAK.open - LEAK.shut) * this.sash;
      const lost = this.room > COLD ? leak * (this.room - OUTSIDE) : 0;
      const before = this.room;
      this.room = Math.max(COLD, before + ((given - lost) * dt) / AIR);
      this.lost += given * dt - (this.room - before) * AIR;
    }
  }
}
