/** A petrol pump and its nozzle that shuts by itself. Lengths in centimetres of the nozzle, volumes in litres, pressures in kilopascal. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const toward = (now: number, goal: number, step: number): number => now + clamp(goal - now, -step, step);

/** Litres in a second with the lever pulled right up (40 litres in a minute), and what comes as soon as the valve opens. */
export const FLOW = { full: 40 / 60, least: 12 / 60 };
/** Tank of the car, and its filler pipe: litres up to the little hole in the tip, and up to where it would run over. */
export const TANK = { full: 50, hole: 50.45, brim: 51.4 };
/** Where the nozzle narrows, in square centimetres. */
export const THROAT = 0.62;
/** Petrol weighs about 0.75 kg a litre. */
const DENSITY = 750;
/** The hole lets in so much air that hardly any suction is left: this share stays. */
export const LEAK = 0.03;
/** Suction that lifts the membrane against its spring. */
export const SPRING = 2.2;
/** Lever: the hand end, the stem of the valve, the pin in front that it turns on. */
export const LEVER = { hand: -12, valve: -1, pin: 4.4, rest: -5.4, pull: 2.7, front: -4.4, drop: 2.1 };
export const SLACK = 0.12;
/** Litres for one turn of the meter. */
export const PER_TURN = 0.5;
/** Slits in the disc that count, so one slit is a hundredth of a litre. */
export const SLITS = 50;
/** Litres for one turn of the pump. */
export const PUMP_TURN = 0.35;

/** Suction in the narrow place at this flow (Bernoulli: half density times speed squared). */
export const suction = (flow: number): number => {
  const speed = (flow * 1000) / THROAT / 100;
  return (0.5 * DENSITY * speed * speed) / 1000;
};
/** Height of the lever at `x` when the hand has pulled by `hand` (0 to 1) and the pin has dropped by `drop` (0 to 1). */
export const leverAt = (x: number, hand: number, drop: number): number => {
  const a = LEVER.rest + LEVER.pull * hand;
  const b = LEVER.front - LEVER.drop * drop;
  return a + ((b - a) * (x - LEVER.hand)) / (LEVER.pin - LEVER.hand);
};
const LIFT = leverAt(LEVER.valve, 1, 0) - leverAt(LEVER.valve, 0, 0) - SLACK;
/** How far the lever lifts the valve off its seat, in centimetres. */
export const valveLift = (hand: number, drop: number): number => Math.max(0, leverAt(LEVER.valve, hand, drop) - leverAt(LEVER.valve, 0, 0) - SLACK);
export const flowAt = (lift: number): number => (lift <= 1e-6 ? 0 : FLOW.least + (FLOW.full - FLOW.least) * clamp(lift / LIFT));

export class Station {
  hand = 0;
  /** What is in the car's tank, and what the meter has counted for this car. */
  tank = 38;
  litres = 0;
  /** Everything that has gone through, for the wheels. */
  through = 0;
  /** The pin in front has slipped: 0 held, 1 down. */
  drop = 0;
  held = true;
  /** Suction above the membrane, and how far that has lifted it. */
  vacuum = 0;
  membrane = 0;
  /** Somebody has put clay into the little hole. */
  clogged = false;
  flow = 0;
  /** Petrol in the spout: how far its beginning and its end have come, 0 to 1. */
  head = 0;
  tail = 0;
  /** Litres that are in the spout and on their way down. */
  spout = 0;
  /** Air drawn in through the hole, and how often it has clicked. */
  air = 0;
  clicks = 0;
  /** Speed of the pump, turns so far, and the time it goes on running. */
  pump = 0;
  turned = 0;
  linger = 0;

  get covered(): boolean {
    return this.clogged || this.tank >= TANK.hole;
  }
  get lift(): number {
    return valveLift(this.hand, this.drop);
  }
  get calm(): boolean {
    return this.flow === 0 && this.pump === 0 && this.vacuum < 0.001 && this.membrane === 0 && this.head === this.tail && (this.held ? this.drop === 0 : this.drop === 1 && this.hand > 0.05);
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < n; i++) this.small(dt / n);
  }

  private pour(v: number): void {
    this.spout -= v;
    this.tank = Math.min(TANK.brim, this.tank + v);
  }

  private small(dt: number): void {
    // The pump runs up to speed before anything comes.
    this.linger = this.hand > 0.05 && this.held ? 3 : Math.max(0, this.linger - dt);
    this.pump = toward(this.pump, this.linger > 0 ? 1 : 0, dt / 0.5);
    this.turned += (FLOW.full / PUMP_TURN) * this.pump * dt;
    this.flow = this.pump > 0.5 ? flowAt(this.lift) : 0;
    const v = this.flow * dt;
    this.through += v;
    this.litres += v;

    // Spout: fills from above, runs empty from above.
    const pace = dt / 0.18;
    if (this.flow > 0) {
      if (this.tail > 0) {
        this.pour(this.spout);
        this.head = this.tail = 0;
      }
      this.spout += v;
      if (this.head === 1) this.pour(v);
      this.head = Math.min(1, this.head + pace);
    } else if (this.head > 0) {
      this.pour(this.spout * Math.min(1, pace / (1 - this.tail)));
      this.tail = Math.min(1, this.tail + pace);
      this.head = Math.min(1, this.head + pace);
      if (this.tail === 1) this.head = this.tail = 0;
    }

    // The narrow place sucks at the room above the membrane. A free hole lets air in.
    const pull = suction(this.flow) * (this.covered ? 1 : LEAK);
    this.vacuum += (pull - this.vacuum) * Math.min(1, dt / 0.05);
    if (this.vacuum < 0.0005) this.vacuum = 0;
    if (!this.covered) this.air += this.flow * dt;
    this.membrane = toward(this.membrane, this.vacuum > SPRING ? 1 : 0, dt / 0.05);

    // The membrane pulls the bolt from between the balls: the pin slips, and the lever has nothing to turn on.
    if (this.held && this.membrane === 1) {
      this.held = false;
      this.clicks++;
    }
    if (this.held) this.drop = 0;
    else if (this.hand > 0.05) this.drop = toward(this.drop, 1, dt / 0.06);
    else {
      this.drop = toward(this.drop, 0, dt / 0.25);
      if (this.drop === 0 && this.membrane === 0) this.held = true;
    }
  }
}

/** The number on the display: litres with two places. */
export const reading = (litres: number): string => (Math.floor(litres * 100 + 1e-6) / 100).toFixed(2).padStart(5, ' ');
/** Where the double piston of the meter stands, -1 to 1. */
export const pistonAt = (litres: number): number => Math.sin((2 * Math.PI * litres) / PER_TURN);
/** Heights in the drawing: floor of the tank, its top, the little hole, and where the filler pipe ends. */
export const HEIGHT = { floor: -23, top: -14, hole: -6.9, brim: -3 };
/** Height of the petrol in the car. */
export const levelAt = (tank: number): number => {
  const { floor, top, hole, brim } = HEIGHT;
  if (tank <= TANK.full) return floor + ((top - floor) * tank) / TANK.full;
  if (tank <= TANK.hole) return top + ((hole - top) * (tank - TANK.full)) / (TANK.hole - TANK.full);
  return hole + ((brim - hole) * (tank - TANK.hole)) / (TANK.brim - TANK.hole);
};
