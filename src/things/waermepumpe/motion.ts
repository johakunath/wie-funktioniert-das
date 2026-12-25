import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { Course, Water, WarmFloor, bends } from '../../engine/warmfloor';

/**
 * Heat pump with a warm floor. One unit is one centimetre. The house is on the left (+x), winter on the right (-x).
 * Temperatures in degrees Celsius, power in watts.
 */
export const FLOOR = { x0: 12, z0: -48, tile: 12, nx: 9, nz: 9, top: 18.5 };
export const PIPE = 12.6;
export const ROWS = [42, 27, 12, -3, -18, -33];

// --- compressor: two spirals, one stands, one circles ------------------------------------------------------------------------------------------------------
/** Both are involutes of a circle with radius `a`, `thick` strong. The second one is turned by half a turn and shifted by `shift`. */
export const SCROLL = { at: [-43, 41, 27] as P3, a: 0.72, thick: 1.05, from: 2.3, to: 5 * Math.PI, shift: 0.72 * Math.PI - 1.05 };
/** Middle line of the fixed spiral, `out` to the outside of it. */
export function spiral(t: number, out = 0): P2 {
  const { a } = SCROLL;
  const r = a * t + out;
  return [a * Math.cos(t) + r * Math.sin(t), a * Math.sin(t) - r * Math.cos(t)];
}
/** Where the moving spiral stands when the motor has turned by `turn`. Its touching points then run inwards. */
export const orbit = (turn: number): P2 => [SCROLL.shift * Math.cos(-turn), SCROLL.shift * Math.sin(-turn)];
/**
 * Places in the pockets of gas between the spirals: `pocket` 0 has just been closed outside, each turn makes a pocket one older.
 * `u` 0 to 1 runs along the crescent, `side` 0 or 1 is one of the two that belong together. Null where there is no room any more.
 */
export function inPocket(turn: number, pocket: number, u: number, side: number): { at: P2; room: number; t: number } | null {
  const phase = (((turn / (2 * Math.PI)) % 1) + 1) % 1;
  // The spirals touch where the shift stands square on them.
  const angle = -2 * Math.PI * phase - Math.PI / 2;
  const last = angle + 2 * Math.PI * Math.floor((SCROLL.to - angle) / (2 * Math.PI));
  const start = last - 2 * Math.PI * (pocket + 1);
  const t = start + 2 * Math.PI * u;
  if (t < SCROLL.from + 0.5 || t > SCROLL.to) return null;
  const room = SCROLL.shift * (1 - Math.cos(t - start));
  const [x, y] = spiral(t, SCROLL.thick / 2 + room / 2);
  const [sx, sy] = orbit(turn);
  return { at: side ? [sx - x, sy - y] : [x, y], room, t };
}

// --- the way of the refrigerant: once round, clockwise as seen by the viewer -----------------------------------------------------------------------------------
export const AIR_ROWS = [27, 35, 43, 51, 59, 67, 75, 83];
export const [AIR_RIGHT, AIR_LEFT] = [-113, -64];
export const COIL_Z = 41;
export const PLATE = { rows: [132, 122, 112, 102, 92, 82], near: 52, far: 88, z: 39, water: 46.5 };
const [cx, cy, cz] = SCROLL.at;
const zigzag = (rows: number[], from: number, to: number, z: number): P3[] => rows.flatMap((y, i): P3[] => (i % 2 ? [[to, y, z], [from, y, z]] : [[from, y, z], [to, y, z]]));
export const HOT: P3[] = bends([[cx, cy, 34.5], [cx, 56, 34.5], [cx, 62, 38], [cx, 108, 44], [cx + 4, 112, 46], [2, 118, 46], [24, 128, 46], [36, PLATE.rows[0], PLATE.z], [PLATE.near, PLATE.rows[0], PLATE.z]], 5);
export const CONDENSE: P3[] = bends(zigzag(PLATE.rows, PLATE.near, PLATE.far, PLATE.z), 4.6);
export const LIQUID: P3[] = bends([[PLATE.near, PLATE.rows[5], PLATE.z], [36, PLATE.rows[5], PLATE.z], [24, 80, 46], [2, 78, 46], [-23, 76, 46], [-27, 70, 46], [-27, 20.5, 46], [-44, 20.5, 44]], 5);
export const VALVE: P3 = [-50, 20.5, 43];
export const COLD_IN: P3[] = bends([[-44, 20.5, 44], [-56, 20.5, 42], [AIR_LEFT + 5, AIR_ROWS[0], COIL_Z], [AIR_LEFT, AIR_ROWS[0], COIL_Z]], 3);
export const EVAPORATE: P3[] = bends(zigzag(AIR_ROWS, AIR_LEFT, AIR_RIGHT, COIL_Z), 3.8);
export const SUCTION: P3[] = bends([[AIR_LEFT, AIR_ROWS[7], COIL_Z], [-59, AIR_ROWS[7], COIL_Z], [-56, 78, 38], [-54, 62, 30], [cx - 11.6, cy + 7, cz], [cx - 11.4, cy, cz]], 4);
/** Through the compressor: from the outside round to the middle. */
const INWARD: P3[] = Array.from({ length: 60 }, (_, i) => {
  const r = mix(11.4, 0.5, i / 59);
  const a = Math.PI - (i / 59) * 4.5 * Math.PI;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a), mix(cz, 32, smooth(0.8, 1, i / 59))];
});
export const round = new Course([[cx, cy, 33], ...HOT, ...CONDENSE.slice(1), ...LIQUID.slice(1), ...COLD_IN.slice(1), ...EVAPORATE.slice(1), ...SUCTION.slice(1), ...INWARD.slice(1), [cx, cy, 33]]);
export const AT = {
  plate: round.near(HOT[HOT.length - 1]),
  liquid: round.near(LIQUID[0]),
  valve: round.near(VALVE),
  air: round.near([AIR_LEFT, AIR_ROWS[0], COIL_Z]),
  suction: round.near([AIR_LEFT, AIR_ROWS[7], COIL_Z]),
  squeeze: round.near(INWARD[0]),
};

// --- the way of the water -------------------------------------------------------------------------------------------------------------------------------------------
export const PUMP: P3 = [101, 77, PLATE.water];
const up: P3[] = bends([[PLATE.far, 77, PLATE.water], [PLATE.near, 77, PLATE.water], ...zigzag([87, 97, 107, 117, 127], PLATE.near, PLATE.far, PLATE.water)], 4.6);
export const SUPPLY: P3[] = bends([[PLATE.far, 127, PLATE.water], [96, 127, PLATE.water], [99, 120, 54], [99, 66, 54], [99, PIPE, 52]], 5);
const snake: P3[] = [[99, PIPE, 52], [99, PIPE, ROWS[0]]];
ROWS.forEach((z, i) => snake.push(...((i % 2 ? [[24, PIPE, z], [97, PIPE, z]] : [[i ? 97 : 92, PIPE, z], [24, PIPE, z]]) as P3[])));
snake.push([111, PIPE, ROWS[5]], [111, PIPE, 44]);
export const SNAKE: P3[] = bends(snake, 7.4);
export const RETURN: P3[] = bends([[111, PIPE, 44], [111, 70, 44], [109, 77, PLATE.water], [PUMP[0], 77, PLATE.water], [PLATE.far, 77, PLATE.water]], 4);
export const course = new Course([...up, ...SUPPLY.slice(1), ...SNAKE.slice(1), ...RETURN.slice(1)]);
export const PLACE = {
  plate: course.near([PLATE.far, 127, PLATE.water]),
  floor: course.near([99, PIPE, 49]),
  back: course.near([111, PIPE + 4, 44]),
  pump: course.near(PUMP),
};

// --- warmth -----------------------------------------------------------------------------------------------------------------------------------------------------------------
/** The same numbers for floor and room as in the Heizung: twelve times faster, and a floor twenty times lighter. */
export const RUSH = 12;
export const WAITING = 60;
export const FLOW = 10;
export const HOLDS = 5.6;
const TOUCH = 0.1;
export const TILE = 1728 / 20;
const CREEP = 0.084;
const UP = 0.144;
export const AIR = 3400;
export const LEAK = 5;
export const COLD = 13;
/** Never warmer than this into the floor. */
export const LIMIT = 42;
/** How easily warmth goes from the air into the cold pipe (fan running, fan standing, thick with ice) and from the hot pipe into the water. */
export const PASS = { fan: 46, still: 4, ice: 0.45, water: 70 };
export const LUMP = { cold: 260, hot: 420 };
/** What the compressor carries away when the cold side is at 0 degrees. */
export const CARRY = 330;
/** Real heat pumps reach a bit less than half of what nature allows. */
export const GOOD = 0.45;
export const outsideOf = (slide: number): number => mix(12, -12, slide);
export const wishOf = (knob: number): number => 12 + 12 * knob;
/** Units of warmth for one unit of electricity. */
export const gain = (cold: number, hot: number): number => clamp((GOOD * (hot + 273)) / Math.max(4, hot - cold), 1.3, 7);

export class Pump {
  readonly water = new Water(course.long, 3.4, COLD);
  readonly floor = new WarmFloor(FLOOR.x0, FLOOR.z0, FLOOR.tile, FLOOR.nx, FLOOR.nz, COLD);
  room = COLD;
  knob = 0;
  /** 0 is a mild day, 1 deep winter. */
  winter = 0.6;
  /** The fan may run. In the experiment it may not. */
  fan = true;
  /** Temperatures of the cold and the hot side of the refrigerant. */
  cold = outsideOf(0.6);
  hot = COLD;
  /** Speed of the compressor, the fan and the water, 0 to 1. */
  work = 0;
  blow = 0;
  speed = 0;
  ice = 0;
  /** Ways and turns, for the picture. */
  turn = 0;
  gone = 0;
  way = 0;
  spin = 0;
  time = 0;
  /** Power right now: electricity, what the compressor carries, what the air gives, what goes into the water. */
  power = 0;
  carry = 0;
  taken = 0;
  given = 0;
  /** Sums of the same, joules, and what has left the house. */
  used = 0;
  fetched = 0;
  lost = 0;

  copy(): Pump {
    const p = new Pump();
    const { water, floor, ...plain } = this;
    Object.assign(p, plain);
    p.water.warm.set(water.warm);
    p.water.gone = water.gone;
    p.floor.warm.set(floor.warm);
    return p;
  }
  get on(): boolean {
    return this.knob > 0.02;
  }
  get outside(): number {
    return outsideOf(this.winter);
  }
  get idle(): boolean {
    return !this.on && this.speed === 0 && this.work === 0 && this.blow < 0.01 && this.ice === 0 && this.room < COLD + 0.1 && this.floor.mean() < COLD + 0.1 && Math.abs(this.cold - this.outside) < 0.3;
  }
  /** Mean temperature of the water in the plates. */
  plates(): number {
    let [sum, n] = [0, 0];
    for (let s = 0; s < PLACE.plate; s += 8) [sum, n] = [sum + this.water.at(s), n + 1];
    return sum / n;
  }

  step(real: number): void {
    const ease = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
    this.time += real;
    this.speed = ease(this.speed, this.on ? 1 : 0, real / 0.8);
    const wish = wishOf(this.knob);
    const top = this.water.at(PLACE.plate - 6);
    const need = this.on ? (LEAK * (wish - this.outside) + 90 * (wish - this.room)) / CARRY : 0;
    const eased = need * clamp((LIMIT - top) / 7);
    const aim = eased < 0.12 ? 0 : clamp(eased, 0.25, 1);
    this.work = ease(this.work, aim, real / 1.6);
    this.blow = ease(this.blow, this.fan && this.on && aim > 0 ? 1 : 0, real / 1.4);
    this.turn += this.work * real * 2 * Math.PI * 0.55;
    this.gone += this.work * real * 34;
    this.spin += this.blow * real * 5.2;
    const parts = Math.max(1, Math.ceil(real * 60 - 0.01));
    const dt = (real / parts) * (this.on || this.speed || this.work ? RUSH : WAITING);
    const { water, floor } = this;
    for (let k = 0; k < parts; k++) {
      // Cold side: the air gives warmth, the compressor carries it off. The colder it gets, the thinner the gas.
      const pass = mix(PASS.still, PASS.fan, this.blow) * mix(1, PASS.ice, this.ice);
      const away = this.work * CARRY * Math.exp(this.cold / 28);
      this.taken = pass * (this.outside - this.cold);
      const times = gain(this.cold, this.hot);
      this.power = away / (times - 1);
      this.carry = away;
      this.cold += ((this.taken - away) * Math.min(dt, 0.2)) / LUMP.cold;
      this.used += this.power * dt;
      this.fetched += away * dt;
      // Hot side: what comes from the compressor goes into the water.
      this.way += this.speed * FLOW * dt;
      water.move(this.speed * FLOW * dt);
      let inside = 0;
      for (let i = 0; i < water.warm.length; i++) if (water.place(i) < PLACE.plate) inside++;
      this.given = 0;
      for (let i = 0; i < water.warm.length; i++) {
        const s = water.place(i);
        const all = HOLDS * water.size;
        if (s < PLACE.plate) {
          const flow = (PASS.water / inside) * (this.hot - water.warm[i]);
          water.warm[i] += (flow * dt) / all;
          this.given += flow;
        } else if (s > PLACE.floor && s < PLACE.back) {
          const near = above[Math.floor((s / course.long) * above.length)];
          let gives = 0;
          for (let q = 0; q < 8; q += 2) {
            const flow = TOUCH * water.size * near[q + 1] * (water.warm[i] - floor.warm[near[q]]);
            gives += flow;
            floor.warm[near[q]] += (flow * dt) / TILE;
          }
          water.warm[i] -= (gives * dt) / all;
        } else {
          const gives = 0.012 * water.size * (water.warm[i] - this.room);
          water.warm[i] -= (gives * dt) / all;
          this.lost += gives * dt;
        }
      }
      this.hot += ((away + this.power - this.given) * dt) / LUMP.hot;
      const up = floor.step(dt, this.room, TILE, CREEP, UP);
      const leaves = this.room > COLD ? LEAK * (this.room - this.outside) : 0;
      const before = this.room;
      this.room = Math.max(COLD, before + ((up - leaves) * dt) / AIR);
      this.lost += up * dt - (this.room - before) * AIR;
      // Ice grows on pipes far below zero when no wind carries the damp away. With the fan it goes again.
      const grows = this.blow < 0.5 && this.work > 0 && this.cold < -10 ? 1 / 150 : -1 / 60;
      this.ice = clamp(this.ice + grows * dt);
    }
  }
}
/** For every centimetre of the way: the tiles above it. */
const above = ((floor: WarmFloor) => course.points.map((p) => floor.round(p[0], p[2])))(new WarmFloor(FLOOR.x0, FLOOR.z0, FLOOR.tile, FLOOR.nx, FLOOR.nz, COLD));

/** Temperature of the refrigerant at a place of its way, and how much of it is gas (0 liquid, 1 gas). */
export function refrigerant(p: Pump, s: number): { warm: number; gas: number } {
  const { cold, hot } = p;
  // Squeezing makes the gas hotter than the water will ever get.
  const peak = hot + 24 * clamp(p.work * 2) * clamp((hot - cold) / 40);
  if (s < AT.plate) return { warm: peak, gas: 1 };
  if (s < AT.liquid) {
    const u = (s - AT.plate) / (AT.liquid - AT.plate);
    return { warm: mix(peak, hot, smooth(0, 0.18, u)) - 4 * smooth(0.85, 1, u), gas: 1 - smooth(0.12, 0.9, u) };
  }
  if (s < AT.valve) return { warm: hot - 4, gas: 0 };
  if (s < AT.air) return { warm: cold, gas: 0.2 };
  if (s < AT.suction) {
    const u = (s - AT.air) / (AT.suction - AT.air);
    return { warm: mix(cold, mix(cold, p.outside, 0.6), smooth(0.86, 1, u)), gas: mix(0.2, 1, smooth(0, 0.88, u)) };
  }
  const base = mix(cold, p.outside, 0.6);
  if (s < AT.squeeze) return { warm: base, gas: 1 };
  const u = (s - AT.squeeze) / (round.long - AT.squeeze);
  return { warm: mix(base, peak, u ** 1.4), gas: 1 };
}
