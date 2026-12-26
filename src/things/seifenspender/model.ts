import { BufferGeometry, CatmullRomCurve3, DoubleSide, InstancedMesh, LatheGeometry, type Group, Matrix4, Mesh, PlaneGeometry, RingGeometry, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, Vector2, Vector3, type MeshPhysicalMaterial } from 'three';
import { type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BALL, BOTTLE, CHAMBER, PIPE, Pump, ROD, SPOUT, type Pipe } from './motion';

const SCALE = 0.13;
/** Thickness of the cut soap in front of the cut plane, so that it never fights with the walls. */
const Z = 0.015;
const HEAD = 7.9;
/** Place of the dish under the spout, and the surface the soap lands on. */
const DISH = { x: -SPOUT.to - 0.05, y: 6.4 };
const COIL = { turns: 6, r: 1.12, low: CHAMBER.low + 1.45 };
/** Where the first ball lies when it has been taken out. */
const ASIDE: P3 = [DISH.x - 0.3, DISH.y - 0.68 + BALL.first, 0];

/** Soap dispenser with its pump, cut in two. Centimetres, the pump about twice as big as a real one. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, chrome, cut } = palette;
  root.scale.setScalar(SCALE);
  const start = new Pump();
  const glaze = palette.shell('#2F6F78', 0.25, 0, { clearcoat: 0.8 });
  const cream = palette.shell('#EFE7D3', 0.45);
  const part1 = palette.shell('#DDE2DE', 0.45);
  const orange = palette.solid('#E9782E', 0.45);
  const wood = palette.solid('#C99258', 0.65);
  const china = palette.solid('#F1EEE6', 0.3, 0, { clearcoat: 0.8 });
  const soapy = (opacity: number): MeshPhysicalMaterial => palette.solid('#8CCB74', 0.16, 0, { clearcoat: 1, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: DoubleSide, emissive: '#3C7A34', emissiveIntensity: 0.25 });
  const piece = kit.piece.bind(kit);
  /** Round hollow part along y, cut in two. The near half goes away. */
  const round = (part: string, profile: P2[], material: MeshPhysicalMaterial, apart: P3, segments = 48, aside: P3 = [3.6, 0, -4]): [Group, Group] => {
    const [far, near] = [piece(part, apart), piece(part, [apart[0] + aside[0], apart[1] + aside[1], apart[2] + aside[2]])];
    kit.halves(profile, material, far, near, cut, segments, 'y');
    kit.lid(near, [0, 0, -7]);
    return [far, near];
  };

  // --- bottle -----------------------------------------------------------------------------------------------------------------------------------------
  const { r, inner, base } = BOTTLE;
  const wall: P2[] = [[0, 0], [0, r - 0.4], [0.35, r], [12.6, r], [13.6, r - 0.35], [14.3, r - 1.3], [14.7, 2.75], [15.6, 2.7], [15.6, 2.35], [14.6, 2.35], [14, r - 1.6], [13.3, inner - 0.25], [12.5, inner], [0.75, inner], [base, inner - 0.35], [base, 0]];
  const [bottle, bottleNear] = round('flasche', wall, glaze, [0, 0, 0], 64, [11, 0, -1]);
  const [cap, capNear] = round('deckel', [[14.9, 2.8], [14.9, 3.15], [16.9, 3.15], [17.25, 2.9], [17.25, 0.95], [16.75, 0.95], [16.75, 2.8]], cream, [0, 4.6, 0], 56, [7, 0, -2]);
  for (const g of [cap, capNear])
    for (let i = 0; i < 40; i++) {
      const a = ((i + 0.5) / 40) * 2 * Math.PI;
      if (Math.sin(a) > 0 === (g === cap)) kit.box([0.12, 1.7, 0.2], cream, g, [3.16 * Math.cos(a), 15.9, 3.16 * Math.sin(a)], 0, [0, -a, 0]);
    }

  // --- pump: chamber with the seat of the first ball, pipe, piston with the seat of the second, rod, head -------------------------------
  const C = CHAMBER.r;
  const seat = CHAMBER.low;
  const [tube, tubeNear] = round('kammer', [[16.7, C], [16.7, 2.75], [16.4, 2.75], [16.4, C + 0.28], [seat + 0.2, C + 0.28], [seat - 0.6, 0.95], [seat - 1.6, 0.95], [seat - 1.6, PIPE.r + 0.16], [seat - 0.75, PIPE.r + 0.05], [seat, 0.95], [seat + 0.35, C]], part1, [0, 0, 0]);
  // Cage: keeps the ball near its seat and carries the spring.
  const cage = piece('kammer', [0, 0, 0]);
  kit.halves([[COIL.low - 0.18, 0.72], [COIL.low - 0.18, C], [COIL.low, C], [COIL.low, 0.72]], part1, cage, null, cut, 40, 'y');
  const [pipe, pipeNear] = round('rohr', [[PIPE.low, PIPE.r], [PIPE.low, PIPE.r + 0.15], [PIPE.high - 0.1, PIPE.r + 0.15], [PIPE.high - 0.1, PIPE.r]], part1, [0, -3.2, 0], 28);
  // Everything that goes up and down is built around the piston at 0.
  const [piston, pistonNear] = round('kolben', [[0, 0.45], [0, C - 0.12], [0.12, C], [0.35, C - 0.1], [0.55, C - 0.1], [0.78, C], [0.9, C - 0.12], [0.9, 1.1], [ROD.low + 0.35, 1], [ROD.low + 0.35, 0.86], [1.05, 0.86], [0.55, 0.45]], orange, [0, 0, 0]);
  const [rod, rodNear] = round('stange', [[ROD.low + 0.35, ROD.r], [ROD.low + 0.35, 0.82], [HEAD - 1, 0.82], [HEAD - 1, ROD.r]], part1, [0, 5, 0], 36);
  const [head, headNear] = [piece('kopf', [0, 9.4, 0]), piece('kopf', [2, 9.4, -5])];
  const top = HEAD + 1.35;
  const w = 0.32;
  // Head: a round button with a channel to the right. Its cut face is drawn as one outline.
  const { r: sr, to } = SPOUT;
  const button: P2[] = [[HEAD - 1.1, 0.82], [HEAD - 1.1, 1.75], [HEAD - 0.8, 1.95], [top - 0.35, 1.95], [top, 1.6], [top, 0], [HEAD + sr, 0], [HEAD + sr, ROD.r], [HEAD - 1, ROD.r], [HEAD - 1, 0.82]];
  kit.halves(button, cream, head, headNear, null, 48, 'y');
  const beak: P2[] = [[-to - 0.1, sr], [-to - 0.1, sr + w], [-1.7, sr + w + 0.12], [-1.7, sr]];
  for (const [g, from] of [[head, 0], [headNear, 1]] as const) kit.turned('x', [...beak, beak[0]], cream, g, [0, HEAD, 0], 32, from ? Math.PI / 2 : -Math.PI / 2, Math.PI);
  // The tip bends down a little.
  kit.halves([[HEAD - 1.05, sr], [HEAD - 1.05, sr + w], [HEAD + sr, sr + w], [HEAD + sr + w, sr], [HEAD + sr + w, 0], [HEAD + sr, 0], [HEAD + sr, sr]].map(([y, q]): P2 => [y, q]), cream, head, headNear, null, 28, 'y');
  // The tip was built around 0, so it is moved to its place.
  for (const g of [head, headNear]) g.children[g.children.length - 1].position.x = -to;
  const outline = new Shape(
    ([[0.82, HEAD - 1.1], [1.75, HEAD - 1.1], [1.95, HEAD - 0.8], [1.95, top - 0.35], [1.6, top], [-1.6, top], [-1.95, top - 0.35], [-1.95, HEAD + sr + w + 0.12], [-to - sr - w, HEAD + sr + w], [-to - sr - w, HEAD - 1.05], [-to - sr, HEAD - 1.05], [-to - sr, HEAD + sr], [ROD.r, HEAD + sr], [ROD.r, HEAD - 1], [0.82, HEAD - 1]] as P2[]).map(([x, y]) => new Vector2(x, y)),
  );
  const under = new Shape(([[-0.82, HEAD - 1.1], [-0.82, HEAD - 1], [-ROD.r, HEAD - 1], [-ROD.r, HEAD - sr], [-to + sr, HEAD - sr], [-to + sr, HEAD - 1.05], [-to + sr + w, HEAD - 1.05], [-to + sr + w, HEAD - sr - w], [-1.95, HEAD - sr - w - 0.1], [-1.95, HEAD - 0.8], [-1.75, HEAD - 1.1]] as P2[]).map(([x, y]) => new Vector2(x, y)));
  kit.face(outline, cut, head, -0.01);
  kit.face(under, cut, head, -0.01);
  kit.lid(headNear, [0, 0, -7]);

  // --- balls and spring ----------------------------------------------------------------------------------------------------------------------------------
  const ballA = piece('kugelUnten', [0, 0, -4]);
  kit.ball(BALL.first, chrome, ballA, [0, 0, 0]);
  const ballB = piece('kugelOben', [0, 1.6, -4]);
  kit.ball(BALL.second, chrome, ballB, [0, 0, 0]);
  const spring = piece('feder', [0, 0, -2]);
  const long = CHAMBER.piston - COIL.low;
  const coil = kit.add(
    new TubeGeometry(new CatmullRomCurve3(Array.from({ length: COIL.turns * 14 + 1 }, (_, i) => new Vector3(COIL.r * Math.cos((i / 14) * 2 * Math.PI), 0.12 + (i / (COIL.turns * 14)) * (long - 0.24), COIL.r * Math.sin((i / 14) * 2 * Math.PI)))), COIL.turns * 22, 0.13, 8),
    steel,
    spring,
  );
  coil.userData.moves = true;

  // --- dish on a block, tiles below -----------------------------------------------------------------------------------------------------------------------
  const block = piece('klotz', [0, 0, 0]);
  kit.box([5.4, DISH.y - 1.1, 5.4], wood, block, [DISH.x - 0.4, (DISH.y - 1.1) / 2, 0], 0.3);
  const dish = piece('schale', [-2.5, 1.5, 0]);
  const at: P3 = [DISH.x - 0.3, DISH.y - 1.1, 0];
  kit.turned('y', [[0, 0], [0, 2], [0.5, 2.6], [1.5, 3.15], [1.65, 3.1], [1.6, 2.95], [0.7, 2.4], [0.4, 1.8], [0.4, 0]], china, dish, at, 56);
  for (let i = -2; i <= 2; i++) kit.box([0.28, 0.06, 2.6 - Math.abs(i) * 0.5], palette.solid('#3B4448', 0.8), dish, [at[0] + i * 0.62, at[1] + 0.41, 0], 0);

  kit.bake();

  // --- soap ---------------------------------------------------------------------------------------------------------------------------------------------------
  const live = <T extends Mesh>(m: T, order = 3): T => {
    m.userData.moves = true;
    m.castShadow = false;
    m.renderOrder = order;
    return m;
  };
  const inBottle = piece('seife', [0, 0, 0]);
  const deep = soapy(0.82);
  const front = live(new Mesh(new BufferGeometry(), deep), 2);
  const skin = live(new Mesh(new RingGeometry(0.6, inner - 0.02, 48, 1, 0, Math.PI).rotateX(Math.PI / 2), deep), 2);
  inBottle.add(front, skin);
  let drawn = -1;
  /** The cut soap: left and right of the pump, and below it. */
  const redraw = (level: number): void => {
    if (Math.abs(level - drawn) < 0.004) return;
    drawn = level;
    front.geometry.dispose();
    const half = (s: number): Shape => {
      const out = inner - 0.02;
      const edge: P2[] = [[PIPE.r + 0.15, PIPE.low], [PIPE.r + 0.15, seat - 1.6], [0.95, seat - 1.6], [0.95, seat - 0.6], [C + 0.28, seat + 0.2], [C + 0.28, 20]];
      const rim: P2[] = [];
      for (let i = 0; i < edge.length; i++) {
        const [x, y] = edge[i];
        if (y >= level) {
          if (i) rim.push([mix(edge[i - 1][0], x, clamp((level - edge[i - 1][1]) / (y - edge[i - 1][1] || 1))), level]);
          break;
        }
        rim.push([x, y]);
      }
      const inside: P2[] = level > PIPE.low ? [[0, PIPE.low], ...rim] : [[0, level]];
      const corners: P2[] = [[0, base], [out - 0.35, base], [out, Math.min(level, base + 0.35)], [out, level], ...inside.reverse()];
      return new Shape(corners.map(([x, y]) => new Vector2(s * x, y)));
    };
    front.geometry = new ShapeGeometry([half(1), half(-1)]);
  };
  const flat = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const thick = soapy(1);
  const inChamber = piece('seife', [0, 0, 0]);
  const column = live(new Mesh(flat, thick));
  const cone = live(new Mesh(new ShapeGeometry(new Shape(([[-PIPE.r, seat - 1.6], [PIPE.r, seat - 1.6], [PIPE.r + 0.05, seat - 0.75], [0.95, seat], [-0.95, seat], [-PIPE.r - 0.05, seat - 0.75]] as P2[]).map(([x, y]) => new Vector2(x, y)))), thick));
  inChamber.add(column, cone);
  const strips = (n: number, parent: Group): Mesh[] => Array.from({ length: n }, () => {
    const m = live(new Mesh(flat, thick));
    parent.add(m);
    return m;
  });
  const inTip = live(new Mesh(flat, thick));
  inChamber.add(inTip);
  const [inPipe, inRod, inSpout] = [strips(5, inChamber), strips(5, inChamber), strips(5, inChamber)];
  // Tiny bubbles swim along, so that one sees where the soap runs.
  const COUNT = 26;
  const beads = live(new InstancedMesh(new SphereGeometry(0.1, 10, 8), palette.solid('#F4FBEF', 0.2, 0, { clearcoat: 1, emissive: '#DFF2D2', emissiveIntensity: 0.4 }), COUNT), 5);
  beads.frustumCulled = false;
  inChamber.add(beads);
  const falling = piece('seife', [0, 0, 0]);
  const strand = live(new Mesh(new LatheGeometry([[0, -1], [0.55, -0.97], [0.9, -0.9], [1, -0.8], [0.8, 0], [0.9, 0.7], [1.15, 1]].map(([x, y]) => new Vector2(x, y)), 20), thick));
  const blob = live(new Mesh(new SphereGeometry(1, 32, 16, 0, 2 * Math.PI, 0, Math.PI / 2), thick));
  blob.castShadow = true;
  falling.add(strand, blob);
  const wind = piece('luft', [0, 0, 0]);
  const puffs = Array.from({ length: 5 }, () => {
    const m = live(new Mesh(new SphereGeometry(0.17, 12, 9), palette.solid('#FFFFFF', 0.5, 0, { transparent: true, opacity: 0.85, depthWrite: false, emissive: '#FFFFFF', emissiveIntensity: 0.35 })), 6);
    wind.add(m);
    return m;
  });
  const m4 = new Matrix4();

  let state = start;
  let rider: Pump | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;
  /** Seconds the button still holds the head down, and how far the ball has been carried out. */
  let hold = 0;
  let away = 0;
  /** Lower end of the soap that falls, and its upper end after it has let go. */
  let tail = { on: false, low: 0, top: 0 };

  const stretch = (list: Mesh[], pipe: Pipe, place: (m: Mesh, a: number, b: number) => void): void => {
    const { spans } = pipe;
    list.forEach((m, i) => {
      m.visible = i < spans.length;
      if (m.visible) place(m, ...spans[i]);
    });
  };

  function arrange(): void {
    const y = CHAMBER.piston - CHAMBER.stroke * state.p;
    for (const g of [bottle, bottleNear, cap, capNear, tube, tubeNear, cage, pipe, pipeNear, block, dish, inBottle, inChamber, falling, wind]) kit.put(g, 0, 0);
    for (const g of [piston, pistonNear, rod, rodNear, head, headNear]) kit.put(g, 0, y);
    kit.put(spring, 0, COIL.low);
    coil.scale.y = (y - COIL.low) / long;
    const lift = BALL.lift;
    const seatA: P3 = [0, seat + 0.24 + lift * state.first, 0];
    const hop = Math.sin(Math.PI * away) * 5;
    kit.put(ballA, mix(seatA[0], ASIDE[0], away), mix(seatA[1], ASIDE[1], away) + hop, -7 * Math.sin(Math.PI * away));
    kit.put(ballB, 0, y + 1.05 + 0.18 + lift * 0.6 * state.second);

    const whole = phases.apart < 0.05;
    inChamber.visible = falling.visible = whole;
    redraw(state.level);
    skin.position.y = state.level;
    // Chamber, pipe, rod and channel.
    const w2 = 2 * C;
    column.position.set(0, seat, Z);
    column.scale.set(w2, Math.max(0.001, Math.min(state.filled, y) - seat), 1);
    stretch(inPipe, state.pipe, (m, a, b) => {
      m.position.set(0, mix(PIPE.low, seat - 1.6, a), Z);
      m.scale.set(2 * PIPE.r, mix(PIPE.low, seat - 1.6, b) - m.position.y, 1);
    });
    cone.visible = state.pipe.spans.some(([, b]) => b > 0.98);
    cone.position.z = Z;
    stretch(inRod, state.rod, (m, a, b) => {
      m.position.set(0, y + mix(0.01, HEAD - sr, a), Z);
      m.scale.set(0.92, y + mix(0.01, HEAD - sr, b) - m.position.y, 1);
    });
    stretch(inSpout, state.spout, (m, a, b) => {
      const [x0, x1] = [mix(ROD.r, -to - sr, a), mix(ROD.r, -to - sr, b)];
      m.position.set((x0 + x1) / 2, y + HEAD - sr, Z);
      m.scale.set(Math.max(0.001, x0 - x1), 2 * sr, 1);
    });
    inTip.visible = state.spout.spans.some(([, b]) => b > 0.98);
    inTip.position.set(-to, y + HEAD - 1.05, Z);
    inTip.scale.set(2 * sr, 1.05 - sr, 1);
    let n = 0;
    const bead = (x: number, h: number, i: number): void => void beads.setMatrixAt(n++, m4.makeTranslation(x, h, -0.02 - 0.01 * i));
    const spread = (pipe: Pipe, count: number, gone: number, place: (u: number, i: number) => void): void => {
      for (let i = 0; i < count; i++) {
        const u = (((i / count + gone) % 1) + 1) % 1;
        if (pipe.spans.some(([a, b]) => u > a && u < b)) place(u, i);
      }
    };
    const side = (i: number): number => 0.22 * Math.sin(i * 2.4);
    spread(state.pipe, 8, state.through.pipe / state.pipe.volume, (u, i) => bead(side(i), mix(PIPE.low + 0.1, seat - 1.6, u), i));
    spread(state.rod, 8, state.through.rod / state.rod.volume, (u, i) => bead(side(i), y + mix(ROD.low + 0.5, HEAD, u), i));
    spread(state.spout, 7, state.through.rod / state.spout.volume, (u, i) => bead(mix(0.2, -to, u), y + HEAD + side(i), i));
    beads.count = n;
    beads.instanceMatrix.needsUpdate = true;

    // What falls, and what lies in the dish.
    const mouth = y + HEAD - 1.05;
    const h = 0.72 * Math.cbrt(state.dish);
    const ground = DISH.y - 0.68;
    blob.visible = h > 0.05;
    blob.position.set(DISH.x - 0.1, ground, 0);
    blob.scale.set(h * 0.95 + 0.1, h * 0.55, h * 0.95 + 0.1);
    strand.visible = tail.on || tail.top > ground + 0.1;
    const upper = tail.on ? mouth + 0.05 : tail.top;
    const lower = Math.max(tail.low, ground);
    strand.position.set(-to, (upper + lower) / 2, 0);
    strand.scale.set(0.3, Math.max(0.2, (upper - lower) / 2), 0.3);
    // Air slips in through the hole beside the pump, as much as soap has left.
    const sucks = whole && state.first > 0.3;
    puffs.forEach((m, i) => {
      const u = (i / 5 + state.breathed / 14) % 1;
      m.visible = sucks;
      m.position.set(mix(2.25, 3.2, u ** 1.5), mix(17.9, 13.2, u), -0.35);
      m.scale.setScalar(Math.sin(Math.PI * u) * 1.1 + 0.1);
    });
    kit.setPhases(phases);
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    if (hold > 0) {
      hold -= dt;
      if (hold <= 0) state.hand = 0;
    }
    state.step(dt);
    away = clamp(away + (state.missing ? dt : -dt) / 0.9);
    const mouth = CHAMBER.piston - CHAMBER.stroke * state.p + HEAD - 1.05;
    if (state.pours > 0) {
      if (!tail.on) tail = { on: true, low: mouth, top: mouth };
      tail.low = Math.max(DISH.y - 0.7, tail.low - 38 * dt);
    } else {
      if (tail.on) tail = { on: false, low: tail.low, top: mouth };
      if (tail.top > DISH.y - 0.7) {
        tail.top -= 38 * dt;
        tail.low = Math.max(DISH.y - 0.7, tail.low - 38 * dt);
      }
    }
    const still = state.calm && hold <= 0 && away === (state.missing ? 1 : 0) && tail.top <= DISH.y - 0.6;
    if (still && rested) return false;
    rested = still;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: with a drop of soap, out of the bottle into the dish ----------------------------------------------------------------------------------
  /** How far the head is down at that point of the way. */
  const down = (s: number): number => (s < 0.5 ? 1 - smooth(0.1, 0.44, s) : smooth(0.56, 0.9, s));
  function pathAt(s: number, target: Vector3): Vector3 {
    const y = CHAMBER.piston - CHAMBER.stroke * down(s);
    const line: [number, P3][] = [
      [0, [2.6, 1.6, -0.5]],
      [0.1, [0.4, 0.75, -0.6]],
      [0.14, [0, 1.2, -0.7]],
      [0.28, [0, seat - 1.2, -0.7]],
      [0.34, [0.85, seat + 0.5, -0.8]],
      [0.42, [0.5, 10.2, -1.4]],
      [0.54, [0.4, 10.4, -1.4]],
      [0.6, [0.2, y - 0.4, -1.3]],
      [0.66, [0.75, y + 1.5, -0.8]],
      [0.8, [0, y + HEAD - 0.4, -0.8]],
      [0.9, [-to, y + HEAD - 0.2, -0.8]],
      [1, [-to - 0.1, DISH.y + 0.4, -0.6]],
    ];
    let i = 0;
    while (i < line.length - 2 && s > line[i + 1][0]) i++;
    const [[a, p], [b, q]] = [line[i], line[i + 1]];
    const u = clamp((s - a) / (b - a));
    return target.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u)).multiplyScalar(SCALE);
  }

  const S = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [-1.4, 1.7, -8],
      target: [S(-3.6), S(11.8), 0],
      size: [S(21), S(26)],
      cutZoom: -0.06,
      cutShift: [0, 0, 0],
      apartZoom: 0.42,
      apartShift: [S(3), S(3.4), 0],
    },
    footprint: [S(11), S(7)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      if (!value) state.hand = hold = 0;
      rested = false;
    },
    input(control, value) {
      if (control === 'pumpen' && value) {
        state.hand = 1;
        hold = 0.62;
      }
      if (control === 'hand') {
        state.hand = clamp(-value);
        hold = 0;
      }
      if (control === 'menge') state.level = mix(0.6, BOTTLE.full, clamp(value));
      rested = false;
    },
    value: (control) => (control === 'menge' ? clamp((state.level - 0.6) / (BOTTLE.full - 0.6)) : 0),
    step,
    setExperiment(value) {
      state.missing = value;
      state.hand = 0;
      if (value) {
        state.hand = 1;
        hold = 0.62;
      }
      rested = false;
    },
    pathAt: (s, target) => pathAt(clamp(s), target),
    ride(s) {
      if (s === null) state = start;
      else {
        state = rider ??= new Pump();
        const p = down(s);
        state.p = p;
        state.air = 0;
        state.first = s > 0.1 && s < 0.44 ? 1 : 0;
        state.second = s > 0.56 && s < 0.9 ? 1 : 0;
        state.through = { pipe: 30 * smooth(0.1, 0.44, s), rod: 30 * smooth(0.56, 0.9, s) };
        state.breathed = 30 * smooth(0.1, 0.44, s);
        state.dish = 24 * smooth(0.9, 1, s);
        const mouth = CHAMBER.piston - CHAMBER.stroke * p + HEAD - 1.05;
        tail = { on: s > 0.86, low: s > 0.86 ? mix(mouth, DISH.y - 0.7, smooth(0.88, 0.98, s)) : 0, top: 0 };
        away = 0;
      }
      if (s === null) tail = { on: false, low: 0, top: 0 };
      riding = s;
      rested = false;
      arrange();
    },
  };
}
