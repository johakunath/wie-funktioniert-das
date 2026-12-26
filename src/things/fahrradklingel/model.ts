import { CatmullRomCurve3, DoubleSide, Group, Mesh, TorusGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { toothed } from '../../engine/teeth';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { AXLE, Bell, HANDLE, PIVOT, PLAY, PUSH, RING, SECTOR, STUD, TALL, TEETH, TO_AXLE, TO_MIDDLE, TONE, armAt, bigTurn, lastTurn, radius } from './motion';

const SCALE = 0.42;
const DEG = Math.PI / 180;
/** Heights above the base plate. */
const Y = { lever: 0.36, big: 0.7, arm: 1.2, ring: 1.33, rim: 0.56, top: 2.7 };
/** Inside of the bell, its thickness, and the handlebar below. */
const DOME = { r: 2.9, thick: 0.1 };
const BAR = { r: 1.1, y: -1.75, long: 12.4 };
const GRIP = 1.42;
const FLOOR = -5.2;
/** Where the bell goes when all is pulled apart: aside, so that it does not hide the rest. */
const LIFTED: P3 = [-6.4, 2.0, 1.2];

/** A bicycle bell on its handlebar. Centimetres; the middle of the bell stands at 0. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -FLOOR * SCALE;
  const start = new Bell();
  const metal = palette.shell('#DCE1E3', 0.16, 0.85, { side: DoubleSide });
  const tube = palette.shell('#C9CFD1', 0.3, 0.7);
  const rubber = palette.shell('#33464B', 0.85);
  const brass = palette.solid('#D3A64B', 0.35, 0.6);
  const copper = palette.solid('#C97B3C', 0.32, 0.6);
  const orange = palette.solid('#E9782E', 0.45);
  const plate = palette.solid('#AEB6B9', 0.45, 0.4);
  const wood = palette.solid('#B98E5F', 0.8);
  const wool = palette.solid('#8463B4', 0.95, 0, { sheen: 0.5, side: DoubleSide });
  const woolPale = palette.solid('#EADFC8', 0.95, 0, { sheen: 0.5 });
  const piece = kit.piece.bind(kit);
  /** From a place seen from above to one in the room. */
  const at = ([x, w]: P2, y: number): P3 => [x, y, -w];
  const circle = (r: number, n = 40, [x, w]: P2 = [0, 0]): Corner[] => Array.from({ length: n }, (_, i): Corner => [x + r * Math.cos((i / n) * 2 * Math.PI), w + r * Math.sin((i / n) * 2 * Math.PI)]);
  /** A plate that lies flat. */
  const flat = (corners: Corner[], holes: Corner[][], tall: number, material: MeshPhysicalMaterial, parent: Object3D, y: number): Mesh => {
    const mesh = kit.plate(shape(corners, ...holes), tall, material, parent, 0, 0.012);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    return mesh;
  };

  // --- stand, handlebar, clamp -------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const stand = piece('staender', [0, 0, 0]);
  for (const [x, r] of [[-4.5, BAR.r + 0.02], [4.7, GRIP + 0.02]]) {
    const [y0, y1] = [FLOOR + 0.35, BAR.y - 0.2];
    const notch: Corner[] = Array.from({ length: 13 }, (_, i): Corner => [r * Math.cos(Math.PI + (i / 12) * Math.PI), BAR.y + r * Math.sin(Math.PI + (i / 12) * Math.PI)]);
    const block = kit.plate(shape([[-1.75, y0, 0.05], [-r - 0.3, y1, 0.08], ...notch, [r + 0.3, y1, 0.08], [1.75, y0, 0.05]]), 0.9, wood, stand, 0, 0.03);
    block.rotation.y = Math.PI / 2;
    block.position.x = x;
  }
  kit.box([11.6, 0.4, 4.6], wood, stand, [0.1, FLOOR + 0.2, 0], 0.1);

  const bar = piece('lenker');
  const pipe = (r: number, wall: number, a: number, b: number): P2[] => [[a, r - wall], [a, r], [b, r], [b, r - wall]];
  kit.turned('x', [[-BAR.long / 2, 0.92], [-BAR.long / 2, BAR.r], [BAR.long / 2, BAR.r], [BAR.long / 2, 0.92], [-BAR.long / 2, 0.92]], tube, bar, [0, BAR.y, 0], 48);
  const grip = piece('griff', [0.9, 0, 0]);
  const ribs: [number, number][] = [[3.3, BAR.r + 0.01], [3.3, 1.75], [3.5, 1.82], [3.62, 1.75], [3.66, GRIP]];
  for (let x = 3.8; x < 5.9; x += 0.3) ribs.push([x, GRIP], [x + 0.05, GRIP - 0.06], [x + 0.13, GRIP - 0.06], [x + 0.18, GRIP]);
  ribs.push([6.22, GRIP - 0.03], [6.3, 1.2], [6.3, 0]);
  kit.turned('x', ribs, rubber, grip, [0, BAR.y, 0], 48);

  const clamp1 = piece('schelle');
  kit.turned('x', [...pipe(1.36, 0.25, -0.55, 0.55), [-0.55, 1.11]], steelDark, clamp1, [0, BAR.y, 0], 48);
  kit.box([1.1, 0.5, 1.1], steelDark, clamp1, [0, -0.3, 0], 0.08);
  for (const z of [-1.62, -1.44]) kit.box([0.9, 0.62, 0.13], steelDark, clamp1, [0, BAR.y, z], 0.03);
  kit.bar('z', 0.17, 0.12, chrome, clamp1, [0, BAR.y, -1.74], 6);

  // --- base plate, post, spring --------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const base = piece('platte', [0, 1, 0]);
  kit.turned('y', [[0, 0], [0, 2.52], [0.05, 2.6], [0.24, 2.6], [0.24, 2.5], [0.12, 2.46], [0.12, 0]], plate, base, [0, 0, 0], 72);
  kit.bar('y', 0.15, 0.7, steel, base, at(AXLE, 0.45), 20);
  kit.bar('y', 0.17, 0.5, steel, base, at(PIVOT, 0.33), 20);
  const post = piece('achse', [0, 1, 0]);
  kit.turned('y', [[0.1, 0], [0.1, 0.36], [0.24, 0.3], [0.24, 0.15], [Y.top + 0.42, 0.15], [Y.top + 0.46, 0.11], [Y.top + 0.46, 0]], steel, post, [0, 0, 0], 28);
  kit.turned('y', [[1.62, 0.15], [1.62, 0.34], [1.68, 0.36], [Y.top - 0.02, 0.36], [Y.top - 0.02, 0.15]], steelDark, post, [0, 0, 0], 6);

  const spring = piece('feder', [0, 1.7, 0]);
  const coil: Vector3[] = [];
  const out = HANDLE.a + 100 * DEG;
  coil.push(new Vector3(...at([PIVOT[0] - 0.95, PIVOT[1] + 0.42], 0.6)));
  for (let i = 0; i <= 84; i++) {
    const a = out + (i / 24) * 2 * Math.PI;
    coil.push(new Vector3(...at([PIVOT[0] + 0.3 * Math.cos(a), PIVOT[1] + 0.3 * Math.sin(a)], 0.6 + (i / 84) * 0.3)));
  }
  kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 260, 0.035, 8), steel, spring);
  kit.bar('y', 0.06, 0.52, steel, base, at([PIVOT[0] - 0.95, PIVOT[1] + 0.36], 0.38), 14);

  // --- lever: thumb piece, arc of teeth ----------------------------------------------------------------------------------------------------------------------------------------------------------------
  const lever = piece('hebel', [0, 1.1, -0.9]);
  const polar = (r: number, a: number): Corner => [r * Math.cos(a), r * Math.sin(a)];
  const wide = (from: number, to: number, half: number, half2: number, a: number): Corner[] => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return ([[from, -half], [to, -half2], [to, half2], [from, half]] as P2[]).map(([x, y]): Corner => [x * c - y * s, x * s + y * c, 0.05]);
  };
  flat(circle(0.42), [circle(0.18, 24)], 0.16, steel, lever, Y.lever);
  flat(wide(0.25, HANDLE.long, 0.26, 0.34, HANDLE.a), [], 0.13, steel, lever, Y.lever);
  const pad = new Group();
  lever.add(pad);
  pad.position.set(...at([(HANDLE.long + 0.1) * Math.cos(HANDLE.a), (HANDLE.long + 0.1) * Math.sin(HANDLE.a)], Y.lever + 0.12));
  pad.rotation.y = HANDLE.a;
  kit.box([1.25, 0.62, 0.36], orange, pad, [0.1, 0, 0], 0.15);
  for (let i = 0; i < 5; i++) kit.box([0.07, 0.5, 0.42], orange, pad, [-0.26 + i * 0.18, 0, 0], 0.03);
  const arc = piece('zahnbogen', [0, 1.1, -0.9]);
  const teeth = toothed(TEETH.sector, radius(TEETH.sector), TALL, SECTOR.from, SECTOR.to);
  const middle = (SECTOR.from + SECTOR.to) / 2;
  const window1: Corner[] = [polar(0.95, middle + 0.1), polar(1.95, SECTOR.from + 0.13), polar(2.02, middle), polar(1.95, SECTOR.to - 0.13)].map(([x, y]): Corner => [x, y, 0.06]);
  flat([...teeth, polar(0.36, SECTOR.to + 0.5), polar(0.36, SECTOR.from - 0.5)], [window1], 0.13, steel, arc, Y.lever);

  // --- big wheel with a small one, and the striking arm on another small one ------------------------------------------------------------------------------------------------------------------------------
  const big = piece('rad', [0, 2.1, 0]);
  const rBig = radius(TEETH.big);
  flat(toothed(TEETH.big, rBig, TALL), [circle(0.16, 24), ...[0, 1, 2, 3].map((i) => circle(0.25, 24, [0.66 * Math.cos((i * Math.PI) / 2), 0.66 * Math.sin((i * Math.PI) / 2)]))], 0.12, brass, big, Y.big);
  const small = piece('ritzel', [0, 2.1, 0]);
  flat(toothed(TEETH.first, radius(TEETH.first), TALL), [circle(0.155, 20)], 0.36, copper, small, Y.lever + 0.09);
  const last = piece('ritzel', [0, 3.1, 0]);
  flat(toothed(TEETH.last, radius(TEETH.last), TALL), [circle(0.16, 20)], 0.3, copper, last, Y.big + 0.03);
  const arm = piece('arm', [0, 3.1, 0]);
  kit.turned('y', [[0.86, 0.16], [0.86, 0.26], [1.12, 0.26], [1.12, 0.42], [1.36, 0.42], [1.4, 0.38], [1.4, 0.16]], steelDark, arm, [0, 0, 0], 28);
  flat([[-RING.at - 0.2, -0.14, 0.1], [-0.5, -0.24, 0.3], [0.5, -0.24, 0.3], [RING.at + 0.2, -0.14, 0.1], [RING.at + 0.2, 0.14, 0.1], [0.5, 0.24, 0.3], [-0.5, 0.24, 0.3], [-RING.at - 0.2, 0.14, 0.1]], [circle(0.16, 20)], 0.09, steelDark, arm, Y.arm);
  for (const s of [-1, 1]) {
    kit.bar('y', RING.pin, 0.36, steel, arm, [s * RING.at, Y.arm + 0.15, 0], 16);
    kit.turned('y', [[0, 0], [0, 0.3], [0.05, 0.3], [0.09, 0.2], [0.09, 0]], steel, arm, [s * RING.at, Y.arm + 0.27, 0], 24);
  }
  const rings = [0, 1].map(() => {
    const g = piece('scheibe', [0, 3.7, 0]);
    kit.turned('y', [[-0.07, RING.hole], [-0.07, RING.r - 0.03], [-0.04, RING.r], [0.04, RING.r], [0.07, RING.r - 0.03], [0.07, RING.hole], [-0.07, RING.hole]], copper, g, [0, 0, 0], 40);
    return g;
  });

  // --- the bell ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  /** Radius of the inside at this height. */
  const inside = (y: number, more = 0): number => (DOME.r + more) * (1 - clamp((y - Y.rim) / (Y.top + more - Y.rim)) ** 2.4) ** (1 / 2.4);
  const skin = (more: number): P2[] => Array.from({ length: 25 }, (_, i): P2 => {
    const y = Y.rim + (Y.top + more - Y.rim) * Math.sin((i / 24) * (Math.PI / 2)) ** 1.15;
    return [y, Math.max(0.17, inside(y, more))];
  });
  const wall: P2[] = [...skin(0).reverse(), [Y.rim - 0.04, DOME.r], [Y.rim - 0.06, DOME.r + 0.05], [Y.rim - 0.04, DOME.r + 0.12], ...skin(DOME.thick)];
  const far = piece('glocke', LIFTED);
  const near = piece('glocke', LIFTED);
  kit.halves(wall, metal, far, near, cut, 44, 'y');
  kit.lid(near, [0, 1.2, -2.2]);
  const studs = piece('nocke', LIFTED);
  for (const a of STUD.at) {
    const [r0, r1] = [STUD.r + 0.08, inside(Y.ring) + 0.02];
    const p = (r: number): P3 => at([r * Math.cos(a), r * Math.sin(a)], Y.ring);
    kit.rod(p(r0), p(r1), 0.16, brass, studs, 20);
    kit.ball(0.16, brass, studs, p(r0 + 0.05), [1, 1, 1], 20);
    kit.ball(0.16, brass, studs, p(r1 + DOME.thick), [1, 1, 1], 20);
  }
  const nut = piece('schraube', [LIFTED[0], LIFTED[1] + 1.2, LIFTED[2]]);
  kit.turned('y', [[Y.top + 0.1, 0.16], [Y.top + 0.1, 0.5], [Y.top + 0.15, 0.52], [Y.top + 0.2, 0.5], [Y.top + 0.42, 0.36], [Y.top + 0.52, 0.2], [Y.top + 0.54, 0]], chrome, nut, [0, 0, 0], 40);

  // --- hat ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [hatFar, hatNear] = [piece('muetze', [0, 0, 0]), piece('muetze', [0, 0, 0])];
  const knit = (more: number): P2[] => Array.from({ length: 21 }, (_, i): P2 => {
    const y = Y.rim + 0.05 + (Y.top + more - Y.rim - 0.05) * Math.sin((i / 20) * (Math.PI / 2)) ** 1.15;
    return [y, Math.max(0.001, inside(y, more))];
  });
  kit.halves([...knit(0.66).reverse(), ...knit(0.94)].map(([y, r]): P2 => [y, Math.max(r, 0.01)]), wool, hatFar, hatNear, cut, 40, 'y');
  const brim: P2[] = Array.from({ length: 17 }, (_, i): P2 => [Y.rim + 0.32 + 0.44 * Math.sin((i / 16) * 2 * Math.PI), DOME.r + 0.66 + 0.3 * Math.cos((i / 16) * 2 * Math.PI)]);
  kit.halves(brim.slice(0, 16), woolPale, hatFar, hatNear, cut, 40, 'y');
  for (let i = 0; i < 26; i++) {
    const [u, v] = [((i * 0.618) % 1) * 2 * Math.PI, Math.acos(1 - (2 * (i + 0.5)) / 26)];
    kit.ball(0.36, woolPale, hatFar, [0.5 * Math.sin(v) * Math.cos(u), Y.top + 1.4 + 0.5 * Math.cos(v), 0.5 * Math.sin(v) * Math.sin(u)], [1, 1, 1], 12);
  }
  kit.lid(hatNear, [0, 1.2, -2.6]);

  kit.bake();

  // --- sound on its way ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const air = piece('klang');
  const waves = Array.from({ length: 5 }, () => {
    const m = new Mesh(new TorusGeometry(1, 0.012, 8, 72).rotateX(Math.PI / 2), palette.solid('#F2B632', 0.6, 0, { transparent: true, opacity: 0, depthWrite: false }));
    m.userData.moves = true;
    m.renderOrder = 4;
    air.add(m);
    return m;
  });

  let state = start;
  let rider: Bell | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let on = false;
  /** Back from a ride: it goes on as before and does not ring again. */
  let returned = false;
  let rested = false;

  function arrange(): void {
    for (const g of [stand, bar, grip, clamp1, base, post, spring, nut, air]) kit.put(g, 0, 0);
    const turned = (g: Group, [x, w]: P2, turn: number): void => {
      kit.put(g, x, 0, -w);
      g.rotation.y = turn;
    };
    for (const g of [lever, arc]) turned(g, PIVOT, state.lever);
    const b = bigTurn(state.lever);
    turned(big, AXLE, b);
    turned(small, AXLE, b);
    turned(last, [0, 0], lastTurn(state.lever));
    turned(arm, [0, 0], armAt(state.lever));
    rings.forEach((g, i) => {
      const a = armAt(state.lever) + i * Math.PI;
      const { swing } = state.rings[i];
      const [x, w] = [RING.at * Math.cos(a) + PLAY * Math.cos(a + swing), RING.at * Math.sin(a) + PLAY * Math.sin(a + swing)];
      kit.put(g, x, Y.ring, -w);
    });
    // The bell trembles: wide and narrow in turns. Much more and much slower than in reality.
    const beat = riding === null ? state.time * 8 : (riding ?? 0) * 90;
    const shake = 0.035 * state.loud * Math.cos(beat * 2 * Math.PI);
    for (const g of [far, near, studs]) {
      kit.put(g, 0, 0);
      g.scale.set(1 + shake, 1, 1 - shake);
    }
    const down = smooth(0, 1, state.covered);
    for (const g of [hatFar, hatNear]) kit.put(g, 0, mix(4.6, 0, down));
    waves.forEach((m, i) => {
      const w = state.waves[i];
      m.visible = !!w && phases.apart < 0.05;
      if (!m.visible) return;
      const r = 3.1 + 5.2 * w.age;
      m.scale.set(r, 1 + 2 * w.power, r);
      m.position.y = Y.ring + 0.3;
      (m.material as MeshPhysicalMaterial).opacity = 0.85 * Math.min(1, w.power + 0.25) * (1 - w.age) ** 1.3;
    });
    kit.setPhases(phases);
    const hatOn = state.covered > 0.02 && phases.apart < 0.05;
    hatFar.visible = hatOn;
    if (!hatOn) hatNear.visible = false;
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    if (state.calm) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride: the push of the thumb, as far as the ear ----------------------------------------------------------------------------------------------------------------------------------------------
  /** The arm is at the left stud after one and a half turns. */
  const HIT = (STUD.at[1] + 2 * Math.PI - armAt(0)) / ((armAt(PUSH) - armAt(0)) / PUSH);
  const HALF = (STUD.at[1] - armAt(0)) / ((armAt(PUSH) - armAt(0)) / PUSH);
  const leverAt = (s: number): number => HALF * smooth(0.1, 0.56, s) + (HIT - HALF) * clamp((s - 0.56) / 0.16) + (PUSH - HIT) * smooth(0.74, 0.86, s);
  function pathAt(s: number, target: Vector3): Vector3 {
    const turn = leverAt(s);
    const onLever = (r: number, a: number, y: number): P3 => at([PIVOT[0] + r * Math.cos(a + turn), PIVOT[1] + r * Math.sin(a + turn)], y);
    const a = armAt(turn);
    const tip = RING.at + PLAY + RING.r;
    const stud = STUD.at[1];
    const contact = radius(TEETH.sector);
    const toMiddle: P2 = [AXLE[0] + rBig * Math.cos(TO_MIDDLE), AXLE[1] + rBig * Math.sin(TO_MIDDLE)];
    const touch: P2 = [PIVOT[0] + contact * Math.cos(TO_AXLE), PIVOT[1] + contact * Math.sin(TO_AXLE)];
    const line: [number, P3][] = [
      [0, onLever(HANDLE.long + 0.2, HANDLE.a, 0.95)],
      [0.12, onLever(0.1, HANDLE.a, 0.75)],
      [0.24, at(touch, 0.6)],
      [0.32, at(AXLE, 0.95)],
      [0.42, at(toMiddle, 0.95)],
      [0.48, at([0.32 * Math.cos(a), 0.32 * Math.sin(a)], 1.5)],
      [0.68, at([tip * Math.cos(a), tip * Math.sin(a)], 1.5)],
      [0.72, at([STUD.r * Math.cos(s < 0.72 ? a : stud), STUD.r * Math.sin(s < 0.72 ? a : stud)], 1.5)],
      [0.78, at([(inside(2) + 0.15) * Math.cos(stud), (inside(2) + 0.15) * Math.sin(stud)], 2.1)],
      [0.86, [0.1, Y.top + 0.75, -0.3]],
      [1, [2.2, Y.top + 1.8, -3.6]],
    ];
    let i = 0;
    while (i < line.length - 2 && s > line[i + 1][0]) i++;
    const u = clamp((s - line[i][0]) / (line[i + 1][0] - line[i][0]));
    const [p, q] = [line[i][1], line[i + 1][1]];
    return target.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u)).multiplyScalar(SCALE).add(root.position);
  }

  const S = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [1.6, 5.4, -7.6],
      target: [S(0.2), S(4.2), S(-0.4)],
      size: [S(15.5), S(11)],
      cutZoom: -0.36,
      cutShift: [S(0.4), S(1.8), S(-0.6)],
      apartZoom: 0.15,
      apartShift: [S(-2.4), S(2), 0],
    },
    footprint: [S(7), S(3.4)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      if (value && !on && !returned) state.ring();
      returned = false;
      on = value;
      if (!on) state.quiet();
      rested = false;
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'klingeln' && value) state.ring();
      if (control === 'hebel') state.thumb = clamp(Math.abs(value));
      rested = false;
    },
    value: () => 0,
    step,
    setExperiment(value) {
      state.hat = value;
      state.quiet();
      if (value) state.ring();
      rested = false;
    },
    keepInView: () => (state.hat ? [[0, S(Y.top + 2.4 - FLOOR), 0]] : []),
    musical: true,
    sound(): Sound {
      const heard = riding === null;
      const free = state.covered < 0.9;
      return {
        tones: [],
        hiss: 0,
        bells: [{ hz: TONE, count: free ? state.hits : 0, power: heard && free ? state.loud : 0, level: free ? 1 : 0 }],
        knock: { count: state.hits, hz: free ? 3600 : 1100, power: heard ? state.power * (free ? 0.25 : 0.7) : 0 },
      };
    },
    pathAt: (s, target) => pathAt(clamp(s), target),
    ride(s) {
      returned = s === null;
      if (s === null) state = start;
      else {
        rider ??= new Bell();
        state = rider;
        state.lever = leverAt(s);
        const after = s - 0.72;
        const back = after > 0 ? -1.4 * Math.exp(-after * 14) * Math.sin(after * 40) : 0;
        state.rings[0].swing = mix(2.4, 0, smooth(0.5, 0.6, s)) + back;
        state.rings[1].swing = mix(-1.9, 0, smooth(0.5, 0.6, s));
        state.loud = after > 0 ? Math.exp(-after * 3.5) : 0;
        state.waves.length = 0;
        for (let k = 0; k < 4; k++) {
          const age = (s - 0.8 - k * 0.05) * 5;
          if (age > 0 && age < 1) state.waves.push({ age, power: 0.8 });
        }
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
