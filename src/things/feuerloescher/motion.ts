import type { P2 } from '../../engine/kit';
import { clamp } from '../../engine/opening';

/**
 * A powder fire extinguisher with a gas cartridge inside, 6 kg. Centimetres, seconds, grams, litres, bar (above the air outside).
 * Heights are measured inside the bottle, from its lowest point.
 */
/** Inside of the bottle: height and radius, from the bottom to the neck. */
export const INSIDE: P2[] = [[0, 0.01], [0.3, 3.2], [1, 5.4], [2.2, 6.8], [3.6, 7.4], [37, 7.4], [39.4, 7.1], [41.2, 6.2], [42.4, 4.9], [46, 4.9]];
export const TOP = INSIDE[INSIDE.length - 1][0];
export function radius(y: number): number {
  for (let i = 1; i < INSIDE.length; i++) {
    const [[a, r], [b, q]] = [INSIDE[i - 1], INSIDE[i]];
    if (y <= b) return r + ((q - r) * clamp((y - a) / (b - a)));
  }
  return INSIDE[INSIDE.length - 1][1];
}
const SLICE = 0.05;
/** Litres below each height. */
const BELOW: number[] = [0];
for (let y = 0; y < TOP - 1e-6; y += SLICE) BELOW.push(BELOW[BELOW.length - 1] + (Math.PI * radius(y + SLICE / 2) ** 2 * SLICE) / 1000);
export const ROOM = BELOW[BELOW.length - 1];
export function below(y: number): number {
  const i = clamp(y / SLICE, 0, BELOW.length - 1.001);
  const k = Math.floor(i);
  return BELOW[k] + (BELOW[k + 1] - BELOW[k]) * (i - k);
}
/** Height up to which so many litres reach. */
export function levelOf(litres: number): number {
  let [lo, hi] = [0, TOP];
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (below(m) < litres) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export const POWDER = 6000;
/** Grams per cubic centimetre: as it lies, whirled up by the gas, and the grains alone. */
const HEAP = { calm: 1.02, loose: 0.93, grain: 2 };
/** Gas in the cartridge, grams of carbon dioxide, and what one gram does in one litre at 20 degrees, bar. */
export const GAS = 90;
const PER_GRAM = (0.08314 * 293) / 44;
/** Lower end of the riser and of the blow pipe. */
export const MOUTH = { riser: 1.5, blow: 2.2 };
/** Full lever at 10 bar, grams of powder a second. */
const FLOW = 300;
/** Gas alone rushes out: so much of it goes every second. */
const RUSH = 0.55;

export class Extinguisher {
  on = false;
  pin = true;
  /** How far the pin has been drawn, how far the button is down, how long it still shakes because the pin blocks it. */
  drawn = 0;
  knob = 0;
  jam = 0;
  struck = false;
  /** Grams of gas in the cartridge and in the bottle, grams of powder. */
  cartridge = GAS;
  gas = 0;
  powder = POWDER;
  loose = 0;
  squeeze = 0;
  /** 0 upright, 1 upside down. */
  tilt = 0;
  over = false;
  /** What leaves the nozzle right now, grams a second. */
  out = { powder: 0, gas: 0 };
  /** What arrives at the fire a moment later. */
  hit = 0;
  /** 0 out, 1 burns fully. */
  fire = 0;
  /** Powder that has settled on the wood. */
  dust = 0;
  /** All powder that has passed, grams, and time. */
  gone = 0;
  time = 0;

  get litres(): number {
    return this.powder / 1000 / (HEAP.calm + (HEAP.loose - HEAP.calm) * this.loose);
  }
  /** Room that is left for the gas: above the powder and between its grains. */
  get free(): number {
    return ROOM - this.powder / 1000 / HEAP.grain;
  }
  get bar(): number {
    return (this.gas * PER_GRAM) / this.free;
  }
  /** The powder lies between these heights of the bottle. Upside down it lies in the neck. */
  get heap(): [number, number] {
    if (this.tilt < 0.5) return [0, levelOf(this.litres)];
    return [levelOf(ROOM - this.litres), TOP];
  }
  /** Is the lower end of the riser in the powder? */
  get dips(): boolean {
    const [a, b] = this.heap;
    return this.powder > 90 && a < MOUTH.riser && b > MOUTH.riser + 0.4;
  }
  get calm(): boolean {
    return (
      !this.on && this.fire === 0 && this.hit === 0 && this.jam === 0 && this.out.powder + this.out.gas === 0 && this.tilt === (this.over ? 1 : 0) && this.drawn === (this.pin ? 0 : 1) &&
      this.knob === (this.struck ? 1 : 0) && (!this.struck || this.cartridge === 0) && this.loose === 0
    );
  }

  pull(): void {
    this.pin = false;
  }
  strike(): void {
    if (this.pin) this.jam = 0.45;
    else this.struck = true;
  }
  /** A full bottle, and the fire burns again. */
  again(): void {
    const fresh = new Extinguisher();
    fresh.on = this.on;
    fresh.over = this.over;
    fresh.tilt = this.tilt;
    fresh.fire = this.on ? Math.max(this.fire, 0.25) : 0;
    fresh.time = this.time;
    if (this.over) {
      // Upside down it is shown at work right away.
      fresh.pin = false;
      fresh.struck = true;
      fresh.squeeze = 0.9;
    }
    Object.assign(this, fresh);
  }
  switch(on: boolean): void {
    this.on = on;
    if (on) this.fire = Math.max(this.fire, 0.35);
    else this.squeeze = 0;
  }
  trouble(on: boolean): void {
    this.over = on;
    this.again();
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  private tick(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) <= speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    this.time += dt;
    this.drawn = go(this.drawn, this.pin ? 0 : 1, 2.2);
    this.jam = Math.max(0, this.jam - dt);
    // First the pin has to be out.
    this.knob = go(this.knob, this.struck && this.drawn === 1 ? 1 : 0, 9);
    this.tilt = go(this.tilt, this.over ? 1 : 0, 0.6);
    if (this.knob === 1 && this.cartridge > 0) {
      const flow = Math.max(this.cartridge * 1.8, 4) * dt;
      const now = Math.min(this.cartridge, flow);
      this.cartridge -= now;
      this.gas += now;
      this.loose = Math.min(1, this.loose + dt * 1.6);
    } else this.loose = this.out.powder > 0 ? this.loose : go(this.loose, 0, 0.05);

    const turning = this.tilt > 0 && this.tilt < 1;
    const open = clamp(this.squeeze) * (turning ? 0 : 1);
    this.out = { powder: 0, gas: 0 };
    if (open > 0.03 && this.bar > 0.15) {
      if (this.dips) {
        const flow = Math.min(this.powder / dt, FLOW * open * Math.sqrt(this.bar / 10));
        // The gas between the grains goes along.
        const share = (flow / 1000 / HEAP.loose - flow / 1000 / HEAP.grain) / this.free;
        this.powder -= flow * dt;
        this.gone += flow * dt;
        this.gas *= Math.exp(-share * dt);
        this.out.powder = flow;
      } else {
        const lost = this.gas * (1 - Math.exp(-RUSH * open * dt));
        this.gas -= lost;
        this.out.gas = lost / dt;
      }
    }
    this.burn(dt);
  }
  private burn(dt: number): void {
    this.hit += (this.out.powder - this.hit) * (1 - Math.exp(-dt / 0.28));
    if (this.out.powder === 0 && this.hit < 1) this.hit = 0;
    this.dust = clamp(this.dust + this.hit * dt * 0.0011);
    if (!this.on) {
      this.fire = Math.max(0, this.fire - dt);
      return;
    }
    if (this.fire === 0) return;
    // It grows as long as something is left to burn. Powder smothers it.
    this.fire = clamp(this.fire + (0.35 * this.fire * (1 - this.fire) + 0.01 * (1 - this.fire) - (0.4 * this.hit) / FLOW) * dt);
    if (this.fire < 0.05 && this.hit > 20) this.fire = 0;
  }
}

// --- the ride: with the gas to the bottom, with the powder out ---------------------------------------------------------------------------------------------------------------
export const RIDE = { mouth: 0.14, bottom: 0.36, riser: 0.42, head: 0.64, nozzle: 0.84 };
