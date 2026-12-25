import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BALL, BINS, GRAIN, GRAINS, LENS, LIP, LONG, OUT, Pen, PITCH, RIB, TILT, dropAt, edge, penAt, rideAt, ribTop, teeth } from './motion';

const SCALE = 0.05;
/** Top of the pad of paper, above the floor. */
const PAPER = 4;
/** The star hangs this high in the pen when the button is not pressed. */
const CAM = 69;
/** Inner step of the metal tip: the spring stands on it. */
const LEDGE = 9.5;
const COLLAR = 17;
/** The magnifier: where its paper is, its middle above that paper, and how much it shows. */
const GLASS: P3 = [-33, 20.4, 0];
const MID = 12;
const VIEW = 24.4;
const R = BALL * LENS;
/** Half width of the line on the paper, on the real ball and on the big one. */
const WIDE = 0.55;
const rimAt = (v: number): number => Math.sqrt(Math.max(0, VIEW * VIEW - (v - MID) ** 2));

/** A ballpoint pen with a click, writing on a pad, and a magnifier that shows its ball. The pen stands at +x (left) and writes towards -x. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, chrome, cut } = palette;
  root.scale.setScalar(SCALE);
  const coat = palette.shell('#2F6B5E', 0.34, 0, { clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const grip = palette.shell('#2A3133', 0.75);
  const nose = palette.shell('#C9CED0', 0.24, 0.9);
  const orange = palette.solid('#E9782B', 0.4, 0, { clearcoat: 0.5 });
  const amber = palette.solid('#F2B632', 0.4, 0, { clearcoat: 0.5 });
  const pale = palette.solid('#EEF0EC', 0.5, 0, { clearcoat: 0.3 });
  const brass = palette.solid('#E2B65A', 0.32, 0.55, { side: DoubleSide });
  const brassLid = palette.shell('#E2B65A', 0.32, 0.55);
  const ink = palette.solid('#1B3A9B', 0.22, 0, { clearcoat: 0.8, side: DoubleSide });
  const tube = palette.solid('#E8F0F2', 0.12, 0, { transparent: true, opacity: 0.26, depthWrite: false, clearcoat: 1 });
  const pearl = palette.solid('#FFFFFF', 0.2, 0.25, { vertexColors: true, clearcoat: 0.8 });
  const wood = palette.solid('#A9805A', 0.62);
  const white = palette.solid('#FBFAF5', 0.9);
  const card = palette.solid('#8D7B66', 0.9);
  const dark = palette.solid('#33393C', 0.6);

  // --- desk and pad ------------------------------------------------------------------------------------------------------------------
  const PAD = { x: [6, 78], z: [-38, 16] };
  const stand = kit.piece(null);
  kit.box([148, 2, 66], wood, stand, [9, 1, -9], 0.9);
  const pad = kit.piece('papier');
  const middle: P2 = [(PAD.x[0] + PAD.x[1]) / 2, (PAD.z[0] + PAD.z[1]) / 2];
  const area: P2 = [PAD.x[1] - PAD.x[0], PAD.z[1] - PAD.z[0]];
  kit.box([area[0], 0.4, area[1]], card, pad, [middle[0], 2.2, middle[1]], 0.1);
  for (let i = 0; i < 4; i++) kit.box([area[0] - 0.5, 0.36, area[1] - 0.5], white, pad, [middle[0] + (i % 2) * 0.16, 2.6 + i * 0.38, middle[1] - (i % 3) * 0.1], 0.04);
  const page = kit.piece('papier');
  const leaf = palette.solid('#FDFCF8', 0.9, 0, { transparent: true });
  kit.box([area[0] - 0.4, 0.1, area[1] - 0.4], leaf, page, [middle[0], -0.05, middle[1]], 0).receiveShadow = true;
  const line = ribbon(GRAINS, (i) => {
    const [a, b] = [penAt((i - 0.5) * GRAIN), penAt((i + 0.5) * GRAIN)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, z] = penAt(i * GRAIN);
    return { x, y: 0.03 + i * 6e-6, z, nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long, wide: WIDE };
  });
  const inked = palette.solid('#FFFFFF', 0.95, 0, { vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide });
  const written = kit.piece('strich', [0, 0, 0], page);
  const trace = kit.add(line, inked, written);
  trace.userData.moves = true;
  trace.castShadow = false;
  trace.renderOrder = 1;

  // --- the pen: its own upright frame, 0 is the ball on the paper ------------------------------------------------------------------------
  const hand = new Group();
  root.add(hand);
  const part = (name: string, apart: P3 = [0, 0, 0]): Group => kit.piece(name, apart, hand);
  const pair = (name: string, apart: P3, near: P3): [Group, Group] => [part(name, apart), part(name, near)];

  const [body, bodyNear] = pair('huelle', [15, 4, 0], [30, 4, 0]);
  kit.halves([[21.5, 4.5], [21.5, 5.35], [24, 5.5], [76.4, 5.5], [77.6, 5.1], [77.6, 3.75], [76.2, 3.75], [76.2, 4.55], [21.5, 4.55]], coat, body, bodyNear, cut, 40, 'y');
  for (const [g, from] of [[body, -Math.PI / 2], [bodyNear, Math.PI / 2]] as const) {
    const rings: P2[] = [[24.6, 5.5], [24.6, 6]];
    for (let i = 0; i < 9; i++) rings.push([25.3 + i * 1.8, 6.05], [26.2 + i * 1.8, 5.75]);
    rings.push([41.4, 6], [41.4, 5.5]);
    kit.turned('y', rings, grip, g, [0, 0, 0], 32, from, Math.PI);
  }
  for (const s of [-1, 1]) kit.face(shape([[s * 5.5, 24.6], [s * 6, 24.6], [s * 6, 41.4], [s * 5.5, 41.4]]), cut, body, -0.01);
  const [tip, tipNear] = pair('spitze', [-14, 6, 0], [-27, 6, 0]);
  const metal: P2[] = [[4.6, 1.75], [4.6, 2.2], [5, 2.6], [10, 4.1], [20.6, 5.3], [21.5, 5.3], [21.5, 4.5], [24, 4.5], [24, 3.7], [LEDGE, 3], [LEDGE, 1.75]];
  kit.halves(metal, nose, tip, tipNear, cut, 40, 'y');
  const inside = palette.solid('#C9CED0', 0.4, 0.5, { side: DoubleSide });
  for (const s of [-1, 1]) kit.face(shape(insetWall([[5, 1.75], [5, 2.5], [10, 4.1], [20.6, 5.3], [20.6, 3.55], [LEDGE, 3], [LEDGE, 1.75]], 0.26).map(([u, r]): Corner => [s * r, u])), inside, tip, -0.03);
  const clip = part('clip', [-32, 2, 0]);
  kit.plate(shape([[5.2, 74.6, 0.3], [5.2, 76, 0.3], [8.3, 76, 1.2], [8.3, 50, 0.8], [6.4, 48, 0.6], [6.4, 49.4, 0.4], [7.5, 51, 0.6], [7.5, 74.6, 0.6]]), 3, chrome, clip, 1.7, 0.1);

  // Sleeve with slanted teeth: its deep slots are open, so that one can watch the star.
  const sleeve = part('huelse', [-14, 10, 0]);
  for (let k = 0; k < 4; k++) {
    const from = k * 2 * PITCH + RIB + 0.02;
    const to = (k + 1) * 2 * PITCH - RIB - 0.02;
    const jump = k * 2 * PITCH + PITCH + RIB;
    const angles = [...steps(from, jump - 1e-4, 8), ...steps(jump + 1e-4, to, 6)];
    kit.add(ring(3.4, 4.45, angles.map((a) => ({ a, low: CAM - edge(a), high: CAM + 5.6 }))), pale, sleeve);
  }
  kit.turned('y', [[CAM + 5.6, 3.4], [CAM + 5.6, 4.45], [CAM + 7, 4.45], [CAM + 7, 3.4], [CAM + 5.6, 3.4]], pale, sleeve, [0, 0, 0], 40);

  const knob = part('knopf', [0, 20, 0]);
  const zig = Array.from({ length: 8 }, (_, k) => {
    const from = k * PITCH - RIB;
    return [...steps(from + 1e-4, from + PITCH / 2 + 2 * RIB, 6), ...steps(from + PITCH / 2 + 2 * RIB + 0.03, from + PITCH - 1e-4, 4)];
  }).flat();
  kit.add(ring(2.35, 3.3, [...zig, zig[0] + 2 * Math.PI].map((a) => ({ a, low: CAM - teeth(a), high: CAM + 9 }))), orange, knob);
  kit.turned('y', [[CAM + 8.9, 0], [CAM + 8.9, 3.3], [CAM + 21, 3.3], [CAM + 22, 2.7], [CAM + 22.3, 0]], orange, knob, [0, 0, 0], 40);
  for (let k = 0; k < 4; k++) kit.add(ring(3.2, 4.3, steps(k * 2 * PITCH - RIB * 0.8, k * 2 * PITCH + RIB * 0.8, 2).map((a) => ({ a, low: CAM + 1.6, high: CAM + 4.4 }))), orange, knob);

  // The star. Its ribs end in the same slant as the teeth.
  const star = part('stern', [0, 12, 0]);
  const turning = new Group();
  star.add(turning);
  kit.turned('y', [[-6, 0], [-6, 2.1], [-5.4, 2.6], [-1.2, 2.6], [-1, 2.15], [3, 2.15], [3.6, 1.6], [3.6, 0]], amber, turning, [0, 0, 0], 32);
  for (let k = 0; k < 4; k++) kit.add(ring(2.3, 4.25, steps(-RIB, RIB, 3).map((d) => ({ a: k * 2 * PITCH + d, low: -5.2, high: -ribTop(0, d) }))), amber, turning);

  // The refill, in the place where it writes.
  const refill = part('mine', [0, 5, 0]);
  const brassNear = part('mine', [7, 5, 0]);
  kit.halves([[0.55, 0.9], [0.5, 1], [0.95, 1.18], [4.6, 1.5], [11, 1.5], [11, 0.95], [4.2, 0.95], [2.6, 0.4], [1.9, 0.35], [1.6, 0.68]], brass, refill, brassNear, cut, 28, 'y');
  kit.turned('y', [[10.8, 1.2], [10.8, 2.3], [12.4, 2.3], [12.8, 2.1], [12.8, 1.7]], pale, refill, [0, 0, 0], 32);
  kit.turned('y', [[COLLAR, 2.1], [COLLAR, 2.9], [COLLAR + 0.9, 2.9], [COLLAR + 0.9, 2.1]], pale, refill, [0, 0, 0], 32);
  const pipe = kit.turned('y', [[12.4, 2.1], [CAM - OUT - 6, 2.1], [CAM - OUT - 6, 1.75], [12.4, 1.75]], tube, refill, [0, 0, 0], 32);
  pipe.castShadow = false;
  pipe.renderOrder = 3;
  pipe.userData.moves = true;
  const paste = part('farbe', [0, 5, 0]);
  kit.turned('y', [[11.2, 0], [11.2, 0.9], [12.6, 1.7], [48.6, 1.7], [49.1, 1.2], [49, 0]], ink, paste, [0, 0, 0], 28);
  kit.face(shape([[-0.93, 4.3], [-0.38, 2.6], [-0.33, 1.7], [0.33, 1.7], [0.38, 2.6], [0.93, 4.3], [0.93, 11.2], [-0.93, 11.2]]), ink, paste, -0.02);
  const small = part('kugel', [0, 5, 0]);
  const tiny = marble(BALL, WIDE, 24, pearl);
  small.add(tiny.mesh);

  const spring = part('feder', [-9, 6, 0]);
  const TURNS = 7;
  const COILED = 9;
  const coil = kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: TURNS * 12 + 1 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI;
    return new Vector3(2.3 * Math.cos(a), (COILED * i) / (TURNS * 12), 2.3 * Math.sin(a));
  })), TURNS * 16, 0.26, 7), steel, spring);
  coil.userData.moves = true;

  // --- the magnifier ---------------------------------------------------------------------------------------------------------------------------
  const lens = new Group();
  lens.position.set(...GLASS);
  root.add(lens);
  const frame = kit.piece('lupe', [0, 0, 0], lens);
  const hoop: P2[] = [[-2, VIEW + 0.5], [-2, VIEW + 2.6], [-1.4, VIEW + 3.2], [1.4, VIEW + 3.2], [2, VIEW + 2.6], [2, VIEW + 0.5], [-2, VIEW + 0.5]];
  kit.turned('z', hoop, chrome, frame, [0, MID, 0], 80);
  kit.bar('y', 1.5, 3.2, chrome, frame, [0, MID - VIEW - 4.2, 0], 24);
  kit.box([26, 2.2, 16], dark, frame, [0, 2.9 - GLASS[1], 0], 0.8);

  // Paper seen through the glass: its thickness is right for this size, below it is the pad.
  const floor = kit.piece('papier', [0, -2, 0], lens);
  const dome = (from: number, to: number, n: number): P2[] => steps(from, to, n).map((v): P2 => [v, rimAt(v)]);
  kit.turned('y', [[-2.1, 0], [-2.1, rimAt(-2.1)], ...dome(-2.1, 0, 3), [0, rimAt(0)], [0, 0]], white, floor, [0, 0, 0], 64);
  kit.turned('y', [[MID - VIEW, 0], ...dome(MID - VIEW + 0.4, -2.2, 10), [-2.2, 0]], card, floor, [0, 0, 0], 64);
  const COLUMNS = 90;
  const REACH = rimAt(0) - 0.3;
  const across = (i: number): number => mix(-REACH, REACH, i / (COLUMNS - 1));
  const big = ribbon(COLUMNS, (i) => ({ x: across(i), y: 0.06, z: 0, nx: 0, nz: 1, wide: Math.min(WIDE * LENS, Math.sqrt(Math.max(0, REACH ** 2 - across(i) ** 2))) }));
  const bigLine = kit.piece('strich', [0, -2, 0], lens);
  const bigTrace = kit.add(big, inked, bigLine);
  bigTrace.userData.moves = true;
  bigTrace.castShadow = false;
  bigTrace.renderOrder = 1;

  const [cup, cupNear] = [kit.piece('fassung', [0, 26, 0], lens), kit.piece('fassung', [-31, 14, -6], lens)];
  const GAP = 0.3;
  const seat = (from: number, to: number): P2[] => steps(from, to, 12).map((a): P2 => [R + (R + GAP) * Math.cos(a), (R + GAP) * Math.sin(a)]);
  const OPEN = 0.72;
  const wall: P2[] = [...seat(LIP, OPEN), [21, 4.2], [26.6, 4.2], [29.4, 8.6], [MID + Math.sqrt(VIEW ** 2 - 8.6 ** 2), 8.6], ...dome(34, 28.4, 5), [8.6, 13], [4.9, 11.1]];
  kit.halves(wall, brass, cup, cupNear, null, 56, 'y');
  for (const s of [-1, 1]) {
    kit.face(shape(wall.map(([v, r]): Corner => [s * r, v])), cut, cup, -0.02);
    const thin = insetWall(wall, 0.75);
    kit.face(shape(thin.map(([v, r]): Corner => [s * r, v])), brass, cup, -0.05);
  }
  const bath = kit.piece('farbe', [27, 24, 0], lens);
  const pool: P2[] = [...steps(LIP - 0.03, OPEN, 12).map((a): P2 => [R + (R + GAP) * Math.cos(a), (R + GAP) * Math.sin(a)]), [21, 4.2], [26.6, 4.2], [29.4, 8.6], [MID + Math.sqrt(VIEW ** 2 - 8.6 ** 2), 8.6], [MID + VIEW, 0]];
  kit.turned('y', pool.slice(12), ink, bath, [0, 0, 0], 40, -Math.PI / 2, Math.PI);
  const under = steps(OPEN, 0, 8).map((a): P2 => [R + (R + 0.02) * Math.cos(a), (R + 0.02) * Math.sin(a)]);
  kit.face(shape([...pool.slice(11).map(([v, r]): Corner => [r, v]), ...pool.slice(11, -1).reverse().map(([v, r]): Corner => [-r, v]), ...under.map(([v, r]): Corner => [-r, v]), ...under.slice(0, -1).reverse().map(([v, r]): Corner => [r, v])]), ink, bath, -0.04);
  const large = kit.piece('kugel', [0, 7, 0], lens);
  const marbleBig = marble(R, WIDE * LENS, 72, pearl);
  large.add(marbleBig.mesh);

  for (const g of [bodyNear, tipNear, brassNear, cupNear]) {
    if (g === brassNear) g.traverse((o) => { if (o instanceof Mesh) o.material = brassLid; });
    kit.lid(g, [0, 0, g === cupNear ? -6 : -4]);
  }
  kit.bake();

  /** Fibres in the paper: they run along under the magnifier. */
  const FLECKS = 46;
  const flecks = new InstancedMesh(new CylinderGeometry(0.09, 0.09, 1, 5).rotateZ(Math.PI / 2), palette.solid('#D5CFC0', 0.9), FLECKS);
  flecks.userData.moves = true;
  flecks.frustumCulled = false;
  flecks.raycast = () => {};
  bigLine.add(flecks);

  // --- state -----------------------------------------------------------------------------------------------------------------------------------------
  let pen = new Pen();
  let mine = pen;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  const [blue, scratch, shine, wet] = [new Color('#0F2A9C'), new Color('#A8A294'), new Color('#D9DEE1'), new Color('#1E3FA6')];
  const [matrix, at, turnBy, size, up] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3(1, 1, 1), new Vector3(0, 1, 0)];
  const tint = new Color();
  let drawn = '';

  /** One cross line of the ribbon: ink, scratch or nothing. */
  const paint = (colours: BufferAttribute, i: number, amount: number, scratched: number): void => {
    const c = amount > 0.08 ? blue : scratch;
    const alpha = amount > 0.08 ? smooth(0, 0.5, amount) : 0.55 * scratched;
    for (const k of [2 * i, 2 * i + 1]) colours.setXYZW(k, c.r, c.g, c.b, alpha);
  };
  const colourBall = (ball: ReturnType<typeof marble>): void => {
    ball.paint((bin, inLine) => {
      const much = pen.film[Math.floor(bin * BINS) % BINS];
      // Thin smears on the sides, so that one sees it turn.
      const smear = Math.max(0, Math.sin(bin * 2 * Math.PI * 3) * Math.sin(bin * 2 * Math.PI * 7 + 1));
      return tint.copy(shine).lerp(wet, inLine ? 0.06 + 0.94 * much : 0.06 + 0.4 * smear);
    });
    ball.mesh.rotation.z = pen.roll;
  };

  const stance = { x: 0, z: 0 };
  const arrange = (): void => {
    const { apart } = phases;
    const [x, z] = penAt(pen.s);
    // Pulled apart, the pen stands upright in the free space.
    stance.x = mix(x, 40, apart);
    stance.z = mix(z, -4, apart);
    hand.position.set(stance.x, PAPER + pen.lift * (1 - apart) + 3 * apart, stance.z);
    hand.rotation.set(0.1 * (1 - apart), 0, TILT * (1 - apart));

    const push = OUT - pen.down;
    for (const g of [refill, brassNear, paste]) kit.put(g, 0, push);
    kit.put(small, 0, push + BALL);
    kit.put(spring, 0, LEDGE + 0.3);
    coil.scale.y = (COLLAR + push - LEDGE - 0.6) / COILED;
    kit.put(star, 0, CAM - pen.down);
    turning.rotation.y = -pen.angle;
    kit.put(knob, 0, -pen.press);
    kit.put(large, 0, R);

    // The old sheet leaves to the front.
    kit.put(page, 0, PAPER, -62 * smooth(0, 1, pen.sheet));
    leaf.opacity = 1 - smooth(0.7, 1, pen.sheet);
    inked.opacity = 1;
    written.visible = pen.sheet < 0.95;
    kit.setPhases(phases);

    // Ink on the pad.
    const colours = line.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < GRAINS; i++) paint(colours, i, pen.line[i], pen.scratch[i]);
    colours.needsUpdate = true;
    // The same line in the magnifier: the piece just behind the ball.
    const shown = big.getAttribute('color') as BufferAttribute;
    const back = heading;
    for (let i = 0; i < COLUMNS; i++) {
      const place = clamp((pen.s - (back * across(i)) / LENS) / GRAIN, 0, GRAINS - 1.001);
      const [a, t] = [Math.floor(place), place % 1];
      const beyond = pen.s - (back * across(i)) / LENS;
      const there = beyond >= 0 && beyond <= LONG && !pen.sheet ? 1 : 0;
      paint(shown, i, there * mix(pen.line[a], pen.line[a + 1], t), there * mix(pen.scratch[a], pen.scratch[a + 1], t));
    }
    shown.needsUpdate = true;
    for (let i = 0; i < FLECKS; i++) {
      const wide = 2 * REACH;
      const fx = ((((i * 0.618 * wide + pen.s * LENS) % wide) + wide) % wide) - REACH;
      const fz = ((i * 0.754877) % 1) * wide - REACH;
      const inside = fx * fx + fz * fz < (REACH - 0.8) ** 2;
      flecks.setMatrixAt(i, inside ? matrix.compose(at.set(fx, 0, fz), turnBy.setFromAxisAngle(up, i * 2.4), size.set(1 + (i % 4) * 0.5, 0.4, 1)) : matrix.makeScale(0, 0, 0));
    }
    flecks.instanceMatrix.needsUpdate = true;
    colourBall(marbleBig);
    colourBall(tiny);
  };
  /** 1 while the line behind the ball lies on the left. */
  let heading = 1;

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    pen.step(dt);
    const now = [pen.s, pen.lift, pen.press, pen.down, pen.roll, pen.sheet, pen.thumb].join('|');
    if (now === drawn) return false;
    drawn = now;
    arrange();
    return true;
  };
  arrange();

  const spot = new Vector3();
  /** The drop, in the units of the model. */
  const dropPlace = (t: number, out: Vector3): Vector3 => {
    const place = dropAt(t);
    const inPen = (u: number, to: Vector3): Vector3 => {
      hand.updateMatrix();
      return to.set(0, u, -1.2).applyMatrix4(hand.matrix);
    };
    const inLens = (x: number, v: number, z: number, to: Vector3): Vector3 => to.set(GLASS[0] + x, GLASS[1] + v, GLASS[2] + z);
    if (place.in === 'pen') return inPen(place.u, out);
    if (place.in === 'air') {
      inPen(5, out);
      inLens(0, 34, -2, spot);
      const k = place.t;
      return out.lerp(spot, k).add(spot.set(0, 16 * Math.sin(Math.PI * k), -14 * Math.sin(Math.PI * k)));
    }
    if (place.in === 'tip') return inLens(0, place.v, -2, out);
    if (place.in === 'ball') return inLens(-(R + 0.6) * Math.sin(place.angle), Math.max(0.5, R + (R + 0.6) * Math.cos(place.angle)), -2, out);
    return inLens(place.way, 0.6, -2, out);
  };

  return {
    root,
    home: { direction: [-1.2, 3.4, -9], target: [5 * SCALE, 46 * SCALE, -6 * SCALE], size: [146 * SCALE, 103 * SCALE], apartZoom: 0.2, apartShift: [-3 * SCALE, 13 * SCALE, 0] },
    footprint: [150 * SCALE, 68 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      if (on !== pen.on && on !== pen.out) pen.click();
      pen.on = on;
    },
    input(control, value) {
      if (control === 'klick' && value) {
        pen.on = true;
        pen.click();
      }
      if (control === 'schreiben' && !Number.isNaN(value) && !pen.sheet) pen.want = value * LONG;
      if (control === 'blatt' && value) pen.blank();
    },
    value: () => pen.want / LONG,
    step,
    setExperiment(on) {
      // Loose again, it writes its way back over the scratch.
      if (!on && pen.stuck) pen.want = 0;
      pen.stuck = on;
      if (!on) return;
      pen.line.fill(0);
      pen.scratch.fill(0);
      pen.s = 0;
      pen.want = LONG;
      drawn = '';
    },
    sound: () => ({ tones: [], hiss: 0, knock: { count: pen.knocks, hz: 2600, power: 0.55 } }),
    tap(name) {
      if (name === 'knopf') {
        pen.on = true;
        pen.click();
      }
    },
    pathAt: (s, out) => dropPlace(clamp(s), out).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) pen = mine;
        riding = null;
        drawn = '';
      } else {
        if (riding === null) mine = pen;
        pen = rideAt(s, mine.knocks);
        riding = s;
      }
      arrange();
    },
  };
}

const steps = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));

/** The same wall, a bit thinner on all sides, for the metal inside its red edge. */
function insetWall(wall: P2[], by: number): P2[] {
  const n = wall.length;
  const area = wall.reduce((sum, [a, r], i) => sum + a * wall[(i + 1) % n][1] - r * wall[(i + 1) % n][0], 0);
  const side = Math.sign(area) * by;
  return wall.map(([a, r], i) => {
    const [p, q] = [wall[(i + n - 1) % n], wall[(i + 1) % n]];
    const [u, w] = [new Vector3(a - p[0], r - p[1]).normalize(), new Vector3(q[0] - a, q[1] - r).normalize()];
    const k = side / Math.max(0.35, 1 + u.dot(w));
    return [a - (u.y + w.y) * k, r + (u.x + w.x) * k];
  });
}

/** A piece of a ring about y between two radii whose lower and upper edge change with the angle. Angle 0 looks at the viewer. */
function ring(inner: number, outer: number, rows: { a: number; low: number; high: number }[]): BufferGeometry {
  const points: number[] = [];
  const spot = ({ a, low, high }: { a: number; low: number; high: number }, out: number, top: number): P3 => {
    const r = out ? outer : inner;
    return [r * Math.sin(a), top ? high : low, -r * Math.cos(a)];
  };
  const quad = (a: P3, b: P3, c: P3, d: P3): void => void points.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < rows.length; i++) {
    const [p, q] = [rows[i], rows[i + 1]];
    quad(spot(p, 1, 0), spot(p, 1, 1), spot(q, 1, 1), spot(q, 1, 0));
    quad(spot(q, 0, 0), spot(q, 0, 1), spot(p, 0, 1), spot(p, 0, 0));
    quad(spot(p, 1, 1), spot(p, 0, 1), spot(q, 0, 1), spot(q, 1, 1));
    quad(spot(p, 0, 0), spot(p, 1, 0), spot(q, 1, 0), spot(q, 0, 0));
  }
  const [first, last] = [rows[0], rows[rows.length - 1]];
  quad(spot(first, 0, 0), spot(first, 0, 1), spot(first, 1, 1), spot(first, 1, 0));
  quad(spot(last, 1, 0), spot(last, 1, 1), spot(last, 0, 1), spot(last, 0, 0));
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  g.computeVertexNormals();
  return g;
}

/** A flat band on the floor with a colour and a strength for every cross line. */
function ribbon(count: number, row: (i: number) => { x: number; y: number; z: number; nx: number; nz: number; wide: number }): BufferGeometry {
  const at = new Float32Array(count * 6);
  const normal = new Float32Array(count * 6);
  const index: number[] = [];
  for (let i = 0; i < count; i++) {
    const { x, y, z, nx, nz, wide } = row(i);
    at.set([x + nx * wide, y, z + nz * wide, x - nx * wide, y, z - nz * wide], i * 6);
    normal.set([0, 1, 0, 0, 1, 0], i * 6);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(at, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(count * 8), 4));
  g.setIndex(index);
  return g;
}

/** The ball with its axis along z. Every place round the axis can be inked. */
function marble(r: number, wide: number, around: number, material: MeshPhysicalMaterial): { mesh: Mesh; paint: (colour: (bin: number, inLine: boolean) => Color) => void } {
  const g = new SphereGeometry(r, around, 28).rotateX(Math.PI / 2);
  const at = g.getAttribute('position');
  const colours = new BufferAttribute(new Float32Array(at.count * 3), 3);
  g.setAttribute('color', colours);
  const mesh = new Mesh(g, material);
  mesh.userData.moves = true;
  mesh.castShadow = mesh.receiveShadow = true;
  const places = Array.from({ length: at.count }, (_, i) => {
    const turn = Math.atan2(-at.getX(i), at.getY(i)) / (2 * Math.PI);
    return { bin: turn - Math.floor(turn), inLine: Math.abs(at.getZ(i)) < wide };
  });
  return {
    mesh,
    paint(colour) {
      places.forEach(({ bin, inLine }, i) => {
        const c = colour(bin, inLine);
        colours.setXYZ(i, c.r, c.g, c.b);
      });
      colours.needsUpdate = true;
    },
  };
}
