/** A pump on a bottle of liquid soap. Units: centimetres for the bottle, the pump is drawn about twice as big as a real one. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const disc = (r: number): number => Math.PI * r * r;

export const BOTTLE = { r: 5, inner: 4.65, base: 0.4, full: 12.6 };
/** Pipe that hangs into the soap: radius inside, lower end, upper end under the first ball. */
export const PIPE = { r: 0.42, low: 0.9, high: 6.2 };
/** Chamber: radius inside, where it begins above the first ball, and the piston when it is up. */
export const CHAMBER = { r: 1.5, low: 7, piston: 14.4, stroke: 3.4 };
/** Hollow rod above the second ball, seen from the piston, and the channel in the head. */
export const ROD = { r: 0.5, low: 1.5, high: 7.4 };
export const SPOUT = { r: 0.42, from: 0, to: 8.6 };
/** Balls: radius and how far they lift. */
export const BALL = { first: 0.72, second: 0.62, lift: 0.55 };
/** Whole strokes in a second: as fast as a hand can push, and as fast as the spring lifts. */
export const PACE = { down: 2.4, up: 0.75 };

export type Kind = 'soap' | 'air';
export interface Piece {
  kind: Kind;
  v: number;
}

/** A pipe that is always full, of soap or of air. What comes in at one end pushes the same amount out at the other. First in the list is lowest. */
export class Pipe {
  parts: Piece[];
  constructor(
    readonly volume: number,
    kind: Kind,
  ) {
    this.parts = [{ kind, v: volume }];
  }
  private take(v: number, top: boolean): Piece[] {
    const out: Piece[] = [];
    while (v > 1e-9 && this.parts.length) {
      const p = this.parts[top ? this.parts.length - 1 : 0];
      const some = Math.min(v, p.v);
      out.push({ kind: p.kind, v: some });
      p.v -= some;
      v -= some;
      if (p.v < 1e-9) top ? this.parts.pop() : this.parts.shift();
    }
    return out;
  }
  private add({ kind, v }: Piece, top: boolean): void {
    if (v <= 0) return;
    const end = this.parts[top ? this.parts.length - 1 : 0];
    if (end?.kind === kind) end.v += v;
    else top ? this.parts.push({ kind, v }) : this.parts.unshift({ kind, v });
  }
  /** Pushes in from below, returns what comes out at the top. */
  up(piece: Piece): Piece[] {
    const out = this.take(piece.v, true);
    this.add({ ...piece }, false);
    return out;
  }
  /** The other way. */
  down(piece: Piece): Piece[] {
    const out = this.take(piece.v, false);
    this.add({ ...piece }, true);
    return out;
  }
  get soap(): number {
    return this.parts.reduce((n, p) => n + (p.kind === 'soap' ? p.v : 0), 0);
  }
  /** From where to where there is soap, as parts of the length from 0 to 1. */
  get spans(): [number, number][] {
    const spans: [number, number][] = [];
    let at = 0;
    for (const { kind, v } of this.parts) {
      if (kind === 'soap') spans.push([at / this.volume, (at + v) / this.volume]);
      at += v;
    }
    return spans;
  }
}

const AREA = { bottle: disc(BOTTLE.inner) - disc(1.2), chamber: disc(CHAMBER.r) };
/** One full stroke, cubic centimetres of the drawing. */
export const STROKE = AREA.chamber * CHAMBER.stroke;
/** Volume of the chamber when the piston is down by `p` strokes. */
export const room = (p: number): number => AREA.chamber * (CHAMBER.piston - CHAMBER.low - CHAMBER.stroke * p);

export class Pump {
  /** Height of the soap in the bottle. */
  level = BOTTLE.full * 0.8;
  /** How far the hand pushes (0 to 1), and how far the piston is down. */
  hand = 0;
  p = 0;
  readonly pipe = new Pipe(disc(PIPE.r) * (PIPE.high - PIPE.low), 'soap');
  readonly rod = new Pipe(disc(ROD.r) * (ROD.high - ROD.low), 'soap');
  readonly spout = new Pipe(disc(SPOUT.r) * (SPOUT.to - SPOUT.from), 'soap');
  /** Air on top of the soap in the chamber. */
  air = 0;
  /** The first ball has been taken out. */
  missing = false;
  /** How far the two balls are lifted. */
  first = 0;
  second = 0;
  /** Everything that has gone through the pipe and through the rod, for the bubbles that swim along. */
  through = { pipe: 0, rod: 0 };
  /** Soap that has come out in all, soap in the dish, and what comes out right now per second. */
  out = 0;
  dish = 0;
  pours = 0;
  /** Air that came into the bottle through the little hole. */
  breathed = 0;

  get soap(): number {
    return room(this.p) - this.air;
  }
  /** Height of the soap in the chamber. */
  get filled(): number {
    return CHAMBER.low + this.soap / AREA.chamber;
  }
  get dips(): boolean {
    return this.level > PIPE.low;
  }
  get calm(): boolean {
    return Math.abs(this.p - this.hand) < 1e-4 && this.first === 0 && this.second === 0 && this.dish < 0.01 && this.pours === 0;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.01));
    let out = 0;
    for (let i = 0; i < n; i++) out += this.small(dt / n);
    this.pours = out / dt;
  }

  /** Moves the piston to `p` and all the soap with it. Returns the soap that comes out. */
  move(p: number): number {
    const v = (p - this.p) * STROKE;
    this.p = p;
    if (v < 0) {
      // Up: the chamber grows and sucks. The second ball is shut, so it comes from the bottle.
      const kind: Kind = this.dips ? 'soap' : 'air';
      if (kind === 'soap') this.level += v / AREA.bottle;
      this.breathed -= v;
      this.through.pipe -= v;
      for (const piece of this.pipe.up({ kind, v: -v })) if (piece.kind === 'air') this.air += piece.v;
      return 0;
    }
    if (v === 0) return 0;
    if (this.missing) {
      // Nothing holds it back below: that is the easy way for the soap.
      const soap = Math.min(v, this.soap);
      this.through.pipe -= v;
      for (const kind of ['soap', 'air'] as const) {
        const some = kind === 'soap' ? soap : v - soap;
        if (some <= 0) continue;
        if (kind === 'air') this.air -= some;
        for (const piece of this.pipe.down({ kind, v: some })) if (piece.kind === 'soap') this.level += piece.v / AREA.bottle;
      }
      return 0;
    }
    // Down: the first ball is shut, everything goes up through the rod. Air lies on top, so it goes first.
    const air = Math.min(v, this.air);
    this.air -= air;
    this.through.rod += v;
    let out = 0;
    for (const piece of [{ kind: 'air' as const, v: air }, { kind: 'soap' as const, v: v - air }])
      for (const up of piece.v > 0 ? this.rod.up(piece) : []) for (const end of this.spout.up(up)) if (end.kind === 'soap') out += end.v;
    return out;
  }

  private small(dt: number): number {
    const before = this.p;
    const out = this.move(this.p + clamp(this.hand - this.p, -PACE.up * dt, PACE.down * dt));
    const way = this.p - before;
    const lift = (now: number, open: boolean): number => clamp(now + (open ? dt : -dt) / 0.09);
    this.first = lift(this.first, way < -1e-9 && !this.missing);
    this.second = lift(this.second, way > 1e-9 && !this.missing);
    this.out += out;
    // The dish has slots, so the soap runs off.
    this.dish = Math.max(0, this.dish + out - dt * (0.6 + 0.12 * this.dish));
    return out;
  }
}
