import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DodecahedronGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Group } from 'three';
import { Track, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { DRUM, LIP, LOAD, LONG, PITCH, START, TILT, calm, level, parked, pushed, radius, refill, step as advance, wander, type Portion } from './motion';

const SCALE = 0.62; // one metre in the hall
const WALL = 0.035; // drawn thicker than real, so that the cut can be seen
const X0 = 1.7; // closed end of the drum
const Y0 = 2;
const [COS, SIN] = [Math.cos(TILT), Math.sin(TILT)];
/** From the frame of the drum (a along the axis, y across it) to the lorry. */
const out = (a: number, y: number): P2 => [X0 - a * COS + y * SIN, Y0 + a * SIN + y * COS];
const [MX, MY] = out(LONG, 0);
const MOULD = { x0: -7.1, x1: -4.7, z: 1.09, floor: 0.07 };
const DEPTH = LOAD / ((MOULD.x1 - MOULD.x0) * 2 * MOULD.z);
const PALE = new Color('#D9D6CC');
const chance = (i: number): number => (((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1;
/** Turns a round way into one that also fills the corners. */
const square = (x: number): number => Math.sign(x) * Math.abs(x) ** 0.6;
/** Height of the spiral above the wall. */
const blade = (a: number): number => 0.17 + (0.19 * (radius(a) - LIP)) / 0.62;

/** Lorry with a drum for concrete, metres. The cab is on the left (+x), the opening at the back. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut, chrome } = palette;
  root.scale.setScalar(SCALE);
  const near = { value: 0 };
  const turned = { value: 0 };
  const lump = { value: 0 };
  const spiralGap = { value: 0 };
  const cream = palette.wedge(palette.shell('#ECE7DA', 0.35, 0, { clearcoat: 0.6 }), { angle: near, turn: turned });
  const stripe = palette.wedge(palette.shell('#2F7F79', 0.35, 0, { side: 2, clearcoat: 0.6 }), { angle: near, turn: turned });
  const inside = palette.wedge(palette.shell('#8C9699', 0.6, 0.3, { side: 2 }), { angle: near, turn: turned });
  const ringSteel = palette.wedge(palette.solid('#C4CACC', 0.25, 0.85, { side: 2 }), { angle: near, turn: turned });
  const amber = palette.wedge(palette.solid('#E3A23A', 0.45, 0.1, { side: 2 }), { angle: spiralGap, turn: turned });
  const mud = palette.wedge(palette.solid('#A3A59F', 0.8, 0, { side: 2 }), { angle: near, turn: lump });
  const mudFace = palette.solid('#A9ABA5', 0.8, 0, { side: 2 });
  const mudFlow = palette.solid('#A3A59F', 0.7);
  const stoneDark = palette.solid('#6F7678', 0.8, 0, { flatShading: true });
  const stoneLight = palette.solid('#D6D2C6', 0.8, 0, { flatShading: true });
  const teal = palette.shell('#2F7F79', 0.32, 0.05, { side: 2, clearcoat: 0.8 });
  const paleTeal = palette.shell('#DDE6E2', 0.4, 0, { side: 2 });
  const pane = palette.solid('#CFE3E8', 0.05, 0, { transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1, side: 2 });
  const iron = palette.solid('#5C666A', 0.5, 0.35);
  const funnelSteel = palette.shell('#C9CFD0', 0.4, 0.45, { side: 2 });
  const chuteSteel = palette.solid('#BFC6C8', 0.38, 0.6, { side: 2 });
  const rubber = palette.solid('#2B3032', 0.85);
  const rim = palette.solid('#D7DBDC', 0.35, 0.5);
  const wood = palette.shell('#C79A62', 0.8, 0, { side: 2 });
  const woodFar = palette.solid('#C79A62', 0.8, 0, { side: 2 });
  const lamp = palette.solid('#F6F1DC', 0.2, 0, { clearcoat: 1 });
  const orange = palette.solid('#E08A2E', 0.4, 0, { clearcoat: 0.5 });
  const seat = palette.solid('#4B5558', 0.8);

  // --- chassis -----------------------------------------------------------------------------------------------
  const frame = kit.piece('rahmen');
  for (const z of [-0.43, 0.43]) kit.box([7.75, 0.24, 0.09], iron, frame, [0.55, 0.92, z], 0.01);
  for (const x of [-3, -2.2, -0.9, 0.5, 1.6]) kit.box([0.1, 0.18, 0.8], iron, frame, [x, 0.92, 0], 0);
  kit.box([0.1, 0.24, 2.2], iron, frame, [-3.36, 0.78, 0], 0.02);
  for (const z of [-0.85, 0.85]) kit.box([0.03, 0.1, 0.26], orange, frame, [-3.42, 0.78, z], 0.01);
  // Bearing for the rollers, and the post for the gearbox.
  const RING = 4;
  const [RX, RY] = out(RING, 0);
  const RO = radius(RING) + WALL + 0.05;
  const small = 0.12;
  const LEAN = 0.62;
  for (const z of [-1, 1]) {
    const [y, w] = [-(RO + small) * Math.cos(LEAN), (RO + small) * Math.sin(LEAN)];
    const [x, h] = [RX + y * SIN, RY + y * COS];
    for (const d of [-0.17, 0.17]) kit.add(new ExtrudeGeometry(shape([[-0.13, 1.03], [0.13, 1.03], [0.07, h + 0.05, 0.06], [-0.07, h + 0.05, 0.06]]), { depth: 0.03, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x + d, 0, z * w), iron, frame);
    kit.box([0.4, 0.05, 0.36], iron, frame, [x, 1.05, z * w], 0.01);
  }
  kit.box([0.5, 0.06, 1.0], iron, frame, [RX + 0.12, 1.06, 0], 0.01);
  kit.plate(shape([[1.75, 1.03], [2.5, 1.03], [2.3, 1.62, 0.05], [2, 1.62, 0.05]]), 0.62, iron, frame, 0, 0.01);
  // Mudguards over the wheels at the back.
  const guard = (x: number, w: number, parent: Group, z: number): void => {
    kit.add(new ExtrudeGeometry(shape([[-0.66, -0.12], [-0.66, 0.35, 0.3], [0.66, 0.35, 0.3], [0.66, -0.12], [0.63, -0.12], [0.63, 0.32, 0.28], [-0.63, 0.32, 0.28], [-0.63, -0.12]]), { depth: w, bevelEnabled: false }).translate(x, 0.72, z - w / 2), rubber, parent);
  };
  for (const x of [-1.5, -2.82]) for (const z of [-0.93, 0.93]) guard(x, 0.6, frame, z);

  const wheels = kit.piece('raeder', [0, -0.75, 0]);
  const wheel = (x: number, z: number, wide: number, side: number): void => {
    kit.turned('z', [[-wide / 2, 0.3], [-wide / 2, 0.44], [-wide / 2 + 0.04, 0.5], [wide / 2 - 0.04, 0.5], [wide / 2, 0.44], [wide / 2, 0.3]], rubber, wheels, [x, 0.5, z], 40);
    kit.turned('z', [[-side * wide * 0.5, 0.31], [-side * wide * 0.42, 0.27], [side * wide * 0.1, 0.22], [side * wide * 0.1, 0]].map(([a, r]): P2 => [-a, r]).reverse(), rim, wheels, [x, 0.5, z], 32);
    kit.bar('z', 0.11, 0.08, steelDark, wheels, [x, 0.5, z + side * wide * 0.16], 24);
    for (let i = 0; i < 8; i++) kit.bar('z', 0.018, 0.05, steelDark, wheels, [x + 0.165 * Math.cos(i * 0.785), 0.5 + 0.165 * Math.sin(i * 0.785), z + side * wide * 0.13], 6);
  };
  for (const side of [-1, 1]) {
    for (const x of [3.65, 2.35]) wheel(x, side * 1.05, 0.3, side);
    for (const x of [-1.5, -2.82]) for (const z of [0.74, 1.08]) wheel(x, side * z, 0.28, side);
  }
  for (const x of [3.65, 2.35, -1.5, -2.82]) kit.bar('z', 0.07, 1.9, steelDark, wheels, [x, 0.5, 0], 20);

  const tank = kit.piece('wassertank', [0, -0.35, -0.9]);
  kit.turned('x', [[-0.62, 0], [-0.62, 0.2], [-0.57, 0.27], [0.57, 0.27], [0.62, 0.2], [0.62, 0]], paleTeal, tank, [0.25, 0.8, -0.82], 40);
  for (const x of [-0.12, 0.62]) kit.turned('x', [[-0.03, 0.275], [0.03, 0.275]], steelDark, tank, [x, 0.8, -0.82], 40);
  kit.bar('y', 0.05, 0.05, steelDark, tank, [0.25, 1.08, -0.82], 20);

  // --- cab ---------------------------------------------------------------------------------------------------------
  const cab = kit.piece('fahrerhaus', [1.15, 0.7, 0]);
  const [B, F] = [2.72, 4.55];
  const profile: Corner[] = [[B, 0.95], [3.05, 0.95], [3.05, 1.12, 0.1], [4.2, 1.12, 0.1], [4.2, 0.5, 0.05], [F, 0.5, 0.1], [F, 1.75, 0.1], [F - 0.2, 2.95, 0.18], [B, 2.95, 0.12]];
  const side: Corner[] = [[3.25, 1.86, 0.06], [4.33, 1.86, 0.08], [4.2, 2.62, 0.1], [3.25, 2.62, 0.06]];
  for (const z of [-1.17, 1.17]) {
    kit.plate(shape(profile, side), 0.05, teal, cab, z, 0.012);
    kit.face(shape(side), pane, cab, z).userData.moves = true;
    // Door: a fine joint and a handle, and the mirror.
    const s = Math.sign(z);
    kit.box([0.012, 1.5, 0.004], black, cab, [3.17, 1.9, z + s * 0.03], 0);
    kit.box([0.16, 0.03, 0.03], black, cab, [3.32, 1.74, z + s * 0.04], 0.01);
    kit.box([0.06, 0.42, 0.2], black, cab, [4.5, 2.3, z + s * 0.2], 0.03);
    kit.rod([4.42, 2.55, z], [4.5, 2.5, z + s * 0.2], 0.014, black, cab, 8);
  }
  const across = (x0: number, y0: number, x1: number, y1: number, thick: number, material: typeof teal): void => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    kit.box([thick, Math.hypot(dx, dy), 2.3], material, cab, [(x0 + x1) / 2, (y0 + y1) / 2, 0], 0, [0, 0, Math.atan2(-dx, dy)]);
  };
  across(F - 0.02, 0.55, F - 0.02, 1.76, 0.05, teal);
  across(F - 0.19, 2.72, F - 0.21, 2.9, 0.05, teal);
  across(B + 0.02, 0.97, B + 0.02, 2.9, 0.05, teal);
  kit.box([F - B - 0.42, 0.05, 2.3], teal, cab, [(F + B) / 2 - 0.1, 2.95, 0], 0.01);
  kit.box([F - B - 0.1, 0.05, 2.28], seat, cab, [(F + B) / 2 - 0.05, 1.14, 0], 0);
  const screen = kit.box([0.012, 1, 2.2], pane, cab, [F - 0.105, 2.24, 0], 0, [0, 0, 0.166]);
  screen.userData.moves = true;
  screen.castShadow = false;
  // Grille, lamps, bumper.
  for (let i = 0; i < 4; i++) kit.box([0.02, 0.05, 1.5], black, cab, [F + 0.012, 1.2 + i * 0.12, 0], 0);
  kit.box([0.1, 0.26, 2.36], paleTeal, cab, [F + 0.02, 0.56, 0], 0.03);
  for (const z of [-0.88, 0.88]) {
    kit.box([0.03, 0.16, 0.34], lamp, cab, [F + 0.02, 0.86, z], 0.01);
    kit.box([0.03, 0.08, 0.14], orange, cab, [F + 0.02, 1.04, z], 0.01);
  }
  for (const z of [-0.6, 0.6]) kit.turned('y', [[0, 0.09], [0.14, 0.08], [0.17, 0.04], [0.17, 0]], orange, cab, [3.9, 2.975, z], 24);
  for (const z of [-0.6, 0.6]) {
    kit.box([0.5, 0.16, 0.5], seat, cab, [3.3, 1.5, z], 0.06);
    kit.box([0.16, 0.75, 0.48], seat, cab, [3.05, 1.92, z], 0.06, [0, 0, 0.14]);
  }
  kit.add(new TorusGeometry(0.2, 0.016, 10, 40).rotateY(Math.PI / 2).rotateZ(-0.6), black, cab, [4.02, 1.82, 0.6]);
  kit.rod([4.02, 1.82, 0.6], [4.35, 1.4, 0.6], 0.025, black, cab, 12);

  // --- the drum. Its own x points from the opening to the cab, and it is turned about it. --------------------------------------
  const HIGH: P3 = [1.6, 2.5, 0];
  const spin = (part: string, apart: P3): Group => {
    const g = kit.piece(part, apart);
    g.rotation.order = 'ZYX';
    kit.put(g, X0, Y0, 0, -TILT);
    return g;
  };
  const back = (profile2: P2[]): P2[] => profile2.map(([a, r]): P2 => [-a, r]);
  const drum = spin('trommel', HIGH);
  const outer = DRUM.map(([a, r]): P2 => [a, r + WALL]);
  // Many points along the wall, so that the light does not run round its corners.
  const fine = (p: readonly (readonly [number, number])[]): P2[] => p.flatMap(([a, r], i): P2[] => (i === p.length - 1 ? [[a, r]] : Array.from({ length: 6 }, (_, k): P2 => [mix(a, p[i + 1][0], k / 6), mix(r, p[i + 1][1], k / 6)])));
  kit.turned('x', back([[-WALL, 0], [-WALL, 0.7], ...fine(outer)]).reverse(), cream, drum, [0, 0, 0], 72);
  kit.turned('x', back([[0, 0], ...fine(DRUM)]), inside, drum, [0, 0, 0], 72);
  kit.turned('x', back([[LONG, LIP - 0.005], [LONG + 0.02, LIP - 0.005], [LONG + 0.02, LIP + WALL + 0.02], [LONG - 0.07, LIP + WALL + 0.03]]), stripe, drum, [0, 0, 0], 56);
  const drumCut = spin('trommel', HIGH);
  for (const s of [-1, 1]) {
    const wall = [...DRUM.map(([a, r]): Corner => [-a, s * r]), ...[...outer].reverse().map(([a, r]): Corner => [-a, s * r])];
    kit.face(shape(wall), cut, drumCut, -0.001);
    kit.face(shape([[0, 0], [0, s * 0.74], [WALL, s * 0.72], [WALL, 0]]), cut, drumCut, -0.001);
  }
  /** Band along both spirals: from radius `r0` to `r1` at the place a, or lying on the drum with the width `wide`. */
  const helix = (r0: (a: number) => number, r1: (a: number) => number, wide: number, from: number, to: number): BufferGeometry => {
    const at: number[] = [];
    const index: number[] = [];
    const n = 220;
    for (const start of [0, Math.PI])
      for (let i = 0; i <= n; i++) {
        const base = at.length / 3;
        for (const [r, d] of [[r0, -wide / 2], [r1, wide / 2]] as const) {
          const a = clamp(mix(from, to, i / n) + d, 0, LONG);
          const t = start + (2 * Math.PI * mix(from, to, i / n)) / PITCH;
          at.push(-a, r(a) * Math.cos(t), r(a) * Math.sin(t));
        }
        if (i < n) index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const skin = (a: number): number => radius(a) + WALL + 0.013;
  kit.add(helix(skin, skin, 0.24, 0.3, 5.05), stripe, drum);
  const spiral = spin('spirale', [-3.6, 2.3, 0]);
  const top = (a: number): number => radius(a) - blade(a);
  kit.add(helix((a) => radius(a) - 0.004, top, 0, 0.12, LONG - 0.05), amber, spiral);
  kit.add(helix(top, top, 0.05, 0.15, LONG - 0.08), amber, spiral);
  const ring = spin('rollen', HIGH);
  kit.turned('x', back([[RING - 0.09, RO - 0.05], [RING - 0.09, RO], [RING + 0.09, RO], [RING + 0.09, RO - 0.05]]), ringSteel, ring, [0, 0, 0], 72);
  const rollers = [-1, 1].map((z) => {
    const g = kit.piece('rollen');
    g.rotation.order = 'ZYX';
    const [y, w] = [-(RO + small) * Math.cos(LEAN), (RO + small) * Math.sin(LEAN)];
    kit.put(g, RX + y * SIN, RY + y * COS, z * w, -TILT);
    kit.turned('x', [[-0.12, 0], [-0.12, small - 0.01], [-0.11, small], [0.11, small], [0.12, small - 0.01], [0.12, 0]], steel, g, [0, 0, 0], 32);
    kit.bar('x', 0.04, 0.4, steelDark, g, [0, 0, 0], 16);
    for (let i = 0; i < 5; i++) kit.bar('x', 0.014, 0.25, black, g, [0, 0.07 * Math.cos(i * 1.257), 0.07 * Math.sin(i * 1.257)], 10);
    return g;
  });
  const drive = spin('antrieb', [0.45, 0.75, 0]);
  kit.turned('x', [[WALL, 0], [WALL, 0.34], [0.1, 0.34], [0.13, 0.27], [0.4, 0.27], [0.44, 0.2], [0.44, 0]], steelDark, drive, [0, 0, 0], 40);
  kit.turned('x', [[0.44, 0.13], [0.72, 0.13], [0.74, 0.1], [0.74, 0]], orange, drive, [0, 0, 0], 32);
  for (let i = 0; i < 10; i++) kit.bar('x', 0.02, 0.03, steel, drive, [0.115, 0.305 * Math.cos(i * 0.628), 0.305 * Math.sin(i * 0.628)], 6);
  for (const z of [-0.06, 0.06]) {
    kit.rod([0.6, -0.1, z], [0.6, -0.55, z * 2.4], 0.028, black, drive, 12);
    kit.bar('y', 0.035, 0.05, chrome, drive, [0.6, -0.135, z], 6);
  }

  // --- concrete in the drum ----------------------------------------------------------------------------------------------------
  const MUD: P3 = [-0.4, 0.75, 0];
  const SLICES = 46;
  const ARC = 20;
  const body = spin('beton', MUD);
  const bodyShape = new BufferGeometry();
  const bodyAt = new BufferAttribute(new Float32Array((SLICES + 2) * (ARC + 3) * 3), 3);
  const bodyNormal = new BufferAttribute(new Float32Array((SLICES + 2) * (ARC + 3) * 3), 3);
  bodyShape.setAttribute('position', bodyAt);
  bodyShape.setAttribute('normal', bodyNormal);
  {
    const wide = ARC + 3;
    const index: number[] = [];
    for (let i = 0; i <= SLICES; i++)
      for (let j = 0; j < wide - 1; j++) {
        if (j === ARC) continue; // between wall and surface: they have their own corners
        const p = i * wide + j;
        index.push(p, p + 1, p + wide, p + 1, p + wide + 1, p + wide);
      }
    bodyShape.setIndex(index);
  }
  const bodyMesh = kit.add(bodyShape, mud, body);
  const face = spin('beton', MUD);
  const faceShape = new BufferGeometry();
  const faceAt = new BufferAttribute(new Float32Array((SLICES + 1) * 2 * 3), 3);
  faceShape.setAttribute('position', faceAt);
  faceShape.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: (SLICES + 1) * 2 }, () => [0, 0, -1]).flat()), 3));
  faceShape.setIndex(Array.from({ length: SLICES }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const faceMesh = kit.add(faceShape, mudFace, face);
  for (const mesh of [bodyMesh, faceMesh]) {
    mesh.userData.moves = true;
    mesh.frustumCulled = false;
  }

  // --- funnel at the top, chute below ----------------------------------------------------------------------------------------------
  const FUNNEL: P3 = [-1.2, 3, 0];
  const [funnel, funnelNear] = [kit.piece('trichter', FUNNEL), kit.piece('trichter', FUNNEL)];
  for (const g of [funnel, funnelNear]) kit.put(g, MX, MY, 0);
  // Rings from the wide mouth down to the spout that reaches into the drum: middle x, y, radius, lean.
  const rings: [number, number, number, number][] = [[-0.62, 1.12, 0.62, 0], [-0.62, 1.05, 0.6, 0], [-0.3, 0.5, 0.31, 0.45], [-0.05, 0.26, 0.23, 0.8], [0.3, 0.07, 0.21, 0.95]];
  const circle = ([x, y, r, lean]: (typeof rings)[number], from: number): P3[] =>
    Array.from({ length: 19 }, (_, i): P3 => {
      const t = from + (i / 18) * Math.PI;
      return [x + r * Math.cos(t) * Math.cos(lean), y + r * Math.cos(t) * Math.sin(lean), r * Math.sin(t)];
    });
  kit.loft(rings.map((r) => circle(r, 0)), funnelSteel, funnel);
  kit.loft(rings.map((r) => circle(r, Math.PI)), funnelSteel, funnelNear);
  for (const s of [-1, 1]) {
    const edge = rings.map(([x, y, r, lean]): P2 => [x + s * r * Math.cos(lean), y + s * r * Math.sin(lean)]);
    kit.face(shape([...edge, ...[...edge].reverse().map(([x, y]): Corner => [x + s * 0.035, y + 0.02])]), cut, funnel, -0.001);
  }
  kit.lid(funnelNear, [0, 0.2, -0.7]);
  // Frame that holds the funnel.
  const strut = kit.piece('rahmen');
  for (const [z, g] of [[-0.72, strut], [0.72, frame]] as const) {
    kit.rod([-3.2, 1.02, z], [MX + 0.05, MY + 0.35, z * 0.9], 0.035, iron, g, 12);
    kit.rod([MX + 0.05, MY + 0.35, z * 0.9], [MX - 0.62, MY + 0.8, z * 0.75], 0.03, iron, g, 12);
  }
  kit.lid(strut, [0, 0, -0.7]);
  const ladder = kit.piece('leiter', [-0.5, 0, 1.4]);
  for (const x of [-0.17, 0.17]) kit.rod([MX - 0.35 + x, 0.7, 1.0], [MX - 0.3 + x, 3.9, 0.8], 0.022, steel, ladder, 10);
  for (let i = 0; i < 10; i++) kit.bar('x', 0.014, 0.34, steel, ladder, [MX - 0.35 + i * 0.005, 0.85 + i * 0.31, 0.99 - i * 0.02], 8);

  const CATCH: P2 = [MX - 0.42, MY - 0.98];
  const END: P2 = [-5.35, 1.12];
  const chute = kit.piece('rutsche', [-0.7, 0.3, 0]);
  const dish = (parent: Group, [x0, y0]: P2, [x1, y1]: P2, r0: number, r1: number): void => {
    const lean = Math.atan2(y1 - y0, x1 - x0) + Math.PI;
    for (const [r, grow] of [[0, 0], [0.02, 1]] as const) {
      const row = (x: number, y: number, w: number): P3[] =>
        Array.from({ length: 15 }, (_, i): P3 => {
          const t = Math.PI + (i / 14) * Math.PI;
          const h = (w + r) * Math.sin(t);
          return [x - h * Math.sin(lean) * 1, y + h * Math.cos(lean) + w * 0.6, (w + r) * Math.cos(t)];
        });
      kit.loft([row(x0, y0, r0), row(x1, y1, r1)], chuteSteel, parent, grow === 1);
    }
  };
  dish(chute, [CATCH[0] + 0.42, CATCH[1] + 0.3], [CATCH[0] - 0.12, CATCH[1] - 0.05], 0.5, 0.26);
  dish(chute, [CATCH[0] + 0.05, CATCH[1] + 0.02], END, 0.24, 0.24);
  kit.bar('y', 0.06, 0.95, iron, chute, [CATCH[0] + 0.1, CATCH[1] - 0.55, 0], 20);
  kit.box([0.5, 0.07, 0.3], iron, chute, [CATCH[0] + 0.32, 1, 0], 0.01);
  kit.rod([CATCH[0] + 0.1, CATCH[1] - 0.85, 0], [mix(CATCH[0], END[0], 0.55), mix(CATCH[1], END[1], 0.55) + 0.02, 0], 0.035, chrome, chute, 14);

  // --- mould -------------------------------------------------------------------------------------------------------------
  const { x0, x1, z: MZ, floor } = MOULD;
  const FORM: P3 = [-0.9, 0, 0];
  const [form, formNear] = [kit.piece('schalung', FORM), kit.piece('schalung', FORM)];
  const [WIDE, MID, TALL] = [x1 - x0, (x0 + x1) / 2, DEPTH + 0.12];
  kit.box([WIDE + 0.16, 0.05, 2 * MZ + 0.16], woodFar, form, [MID, floor - 0.025, 0], 0);
  const board = (parent: Group, material: typeof wood, size: P3, at: P3): void => {
    for (let i = 0; i < 4; i++) kit.box([size[0], TALL / 4 - 0.008, size[2]], material, parent, [at[0], floor + (i + 0.5) * (TALL / 4), at[2]], 0.004);
  };
  board(form, woodFar, [WIDE + 0.12, 0, 0.05], [MID, 0, MZ + 0.025]);
  for (const x of [x0 - 0.03, x1 + 0.03]) {
    board(form, woodFar, [0.05, 0, MZ], [x, 0, MZ / 2]);
    board(formNear, wood, [0.05, 0, MZ], [x, 0, -MZ / 2]);
    kit.face(shape([[x - 0.025, floor], [x + 0.025, floor], [x + 0.025, floor + TALL], [x - 0.025, floor + TALL]]), cut, form, -0.002);
  }
  kit.face(shape([[x0 - 0.08, floor - 0.05], [x1 + 0.08, floor - 0.05], [x1 + 0.08, floor], [x0 - 0.08, floor]]), cut, form, -MZ - 0.082);
  board(formNear, wood, [WIDE + 0.12, 0, 0.05], [MID, 0, -MZ - 0.025]);
  for (const x of [x0 + 0.3, MID, x1 - 0.3]) {
    kit.box([0.08, TALL + 0.05, 0.06], wood, formNear, [x, floor + TALL / 2, -MZ - 0.08], 0.006);
    kit.box([0.08, TALL + 0.05, 0.06], woodFar, form, [x, floor + TALL / 2, MZ + 0.08], 0.006);
  }
  kit.lid(formNear, [0, 0, -0.6]);
  const rods = kit.piece('schalung', FORM);
  for (let i = 0; i < 7; i++) kit.bar('z', 0.014, 2 * MZ - 0.1, steelDark, rods, [mix(x0 + 0.2, x1 - 0.2, i / 6), floor + 0.13, 0], 8);
  for (let i = 0; i < 6; i++) kit.bar('x', 0.014, WIDE - 0.1, steelDark, rods, [MID, floor + 0.155, mix(-MZ + 0.2, MZ - 0.2, i / 5)], 8);
  const slab = kit.piece('beton', FORM);
  const slabMesh = kit.add(new BoxGeometry(WIDE - 0.012, 1, 2 * MZ - 0.012).translate(0, 0.5, 0), mudFlow, slab, [MID, floor + 0.002, 0]);
  slabMesh.userData.moves = true;
  const pile = kit.ball(1, mudFlow, slab, [END[0] - 0.3, floor, 0]);
  pile.userData.moves = true;

  // Pipe of the concrete plant: it comes down when it is needed.
  const silo = kit.piece('silo');
  kit.turned('y', [[0, 0.24], [0.5, 0.3], [2.6, 0.3], [2.6, 0.28], [0.5, 0.28], [0, 0.22], [0, 0.24]], funnelSteel, silo, [0, 0, 0], 36);
  kit.turned('y', [[0.52, 0.34], [0.6, 0.34], [0.6, 0.3]], steelDark, silo, [0, 0, 0], 36);

  kit.bake();

  // --- rows of equal parts --------------------------------------------------------------------------------------------------
  const rows = (geometry: BufferGeometry, material: typeof mudFace, count: number, parent: Group): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const marks = spin('spirale', HIGH);
  const MARKS = 14;
  const markRow = rows(new BoxGeometry(1, 1, 1), cut, MARKS, marks);
  markRow.castShadow = false;
  const PEBBLES = 150;
  const pebbles = [stoneDark, stoneLight].map((m) => rows(new DodecahedronGeometry(1, 0), m, PEBBLES / 2, face));
  /** Concrete on its way: a skin around the path, as thick as what is coming along. */
  const flowing = kit.piece('beton', [-0.7, 0.3, 0]);
  const stream = (track: Track, rings: number, flat: number): { mesh: Mesh; lay(portions: Portion[], thick: number, shift: number): void } => {
    const EDGE = 12;
    const geometry = new BufferGeometry();
    const at = new BufferAttribute(new Float32Array((rings + 1) * (EDGE + 1) * 3), 3);
    geometry.setAttribute('position', at);
    const index: number[] = [];
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < EDGE; j++) {
        const p = i * (EDGE + 1) + j;
        index.push(p, p + EDGE + 1, p + 1, p + 1, p + EDGE + 1, p + EDGE + 2);
      }
    geometry.setIndex(index);
    const mesh = new Mesh(geometry, mudFlow);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    flowing.add(mesh);
    const [p, q, along, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    return {
      mesh,
      lay(portions, thick, shift) {
        mesh.visible = portions.length > 0;
        if (!mesh.visible) return;
        for (let i = 0; i <= rings; i++) {
          const t = i / rings;
          track.at(t, p);
          track.at(clamp(t - 0.03), q);
          along.subVectors(track.at(clamp(t + 0.03), new Vector3()), q).normalize();
          up.set(-along.y, along.x, 0);
          if (up.y < 0) up.negate();
          // Thickness from the portions around this place.
          let v = 0;
          for (const portion of portions) v += portion.v * Math.max(0, 1 - Math.abs(portion.s - t) * 22);
          const r = thick * Math.sqrt(v) * (1 + 0.1 * Math.sin(t * 46 - shift * 7) + 0.07 * Math.sin(t * 83 - shift * 12));
          for (let j = 0; j <= EDGE; j++) {
            const b = (j / EDGE) * 2 * Math.PI;
            const wave = 1 + 0.09 * Math.sin(b * 3 + t * 30 - shift * 5);
            const h = Math.cos(b) * r * flat * wave;
            at.setXYZ(i * (EDGE + 1) + j, p.x + up.x * h, p.y + up.y * h, Math.sin(b) * r * wave);
          }
        }
        at.needsUpdate = true;
        geometry.computeVertexNormals();
      },
    };
  };

  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const place = new Vector3();
  const size = new Vector3();
  const put = (row: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, turn = 0): void => {
    quaternion.setFromAxisAngle(AXIS, turn);
    row.setMatrixAt(i, matrix.compose(place.set(x, y, z), quaternion, size.set(sx, sy, sz)));
  };
  const AXIS = new Vector3(0, 0, 1);

  // --- ways of the concrete --------------------------------------------------------------------------------------------------
  const p3 = ([x, y]: P2, z = 0): P3 => [x, y, z];
  const ground = (a: number, up = 0.09): P2 => out(a, -radius(a) + up);
  const falling = new Track()
    .run(0.3, line([MX - 0.6, MY + 2.3, 0], [MX - 0.55, MY + 0.85, 0]))
    .run(0.5, line([MX - 0.55, MY + 0.85, 0], [MX + 0.2, MY + 0.08, 0]))
    .run(0.62, line([MX + 0.2, MY + 0.08, 0], p3(ground(4.95))))
    .run(1, line(p3(ground(4.95)), p3(ground(3.3))));
  const lip = out(LONG + 0.02, -LIP + 0.09);
  const drop: P2 = [CATCH[0] + 0.02, CATCH[1] + 0.13];
  const running = new Track()
    .run(0.2, line(p3(lip), p3(drop)))
    .run(0.72, line(p3(drop), [END[0], END[1] + 0.06, 0]))
    .run(1, (t, v) => v.set(END[0] - 0.36 * t, mix(END[1] + 0.06, floor + 0.25, t * t), 0));

  const raining = stream(falling, 40, 1);
  const leavingDrum = stream(running, 56, 0.6);

  // The ride of one pebble. During the way in and the way out it sits right in front of a spiral.
  const [IN, UP, BACK, TURN, OUT, DOWN] = [0.14, 0.4, 0.46, 0.6, 0.8, 0.93];
  const [A0, A1] = [4.8, 0.75];
  const rideAngle = (t: number): number => {
    const run = (a: number): number => (-a * 2 * Math.PI) / PITCH;
    if (t < IN) return run(A0) - (IN - t) * 12;
    if (t < UP) return run(mix(A0, A1, (t - IN) / (UP - IN)));
    const still = run(A1) + 0.9 * (1 - (1 - clamp((t - UP) / 0.1)) ** 2);
    if (t < TURN) return still;
    // Turned back: the spiral behind the pebble takes over.
    const go = clamp((t - TURN) / (OUT - TURN));
    const last = run(LONG) - still;
    return still + last * go + (t > OUT ? -(t - OUT) * 14 : 0);
  };
  const surface = (a: number, slope: number, amount = START): P2 => out(a, level(amount, slope) - slope * a - 0.05);
  const rideSlope = (t: number): number => mix(pushed(6), pushed(-12), smooth(TURN, TURN + 0.1, t));
  const path = (t: number, v: Vector3): Vector3 => {
    if (t < IN) return falling.at((t / IN) * 0.62, v);
    if (t < UP) return v.set(...p3(ground(mix(A0, A1, (t - IN) / (UP - IN)))));
    const slope = rideSlope(t);
    const [low, high] = [ground(A1), surface(A1 + 0.15, slope)];
    if (t < BACK) return v.set(...p3([mix(low[0], high[0], (t - UP) / (BACK - UP)), mix(low[1], high[1], smooth(UP, BACK, t))]));
    // Along the top back towards the opening, and down again to the wall.
    const far = 2.6;
    if (t < 0.55) return v.set(...p3(surface(mix(A1 + 0.15, far, (t - BACK) / (0.55 - BACK)), slope)));
    if (t < TURN) {
      const k = smooth(0.55, TURN, t);
      const [a, b] = [surface(far, slope), ground(far)];
      return v.set(...p3([mix(a[0], b[0], k), mix(a[1], b[1], k)]));
    }
    if (t < OUT) return v.set(...p3(ground(mix(far, LONG + 0.02, (t - TURN) / (OUT - TURN)))));
    return running.at(clamp((t - OUT) / (DOWN - OUT)) * 0.99, v);
  };

  // --- state ------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let s = parked();
  let slide = 0.5;
  let on = false;
  let forgotten = false;
  let mixing = 0; // how far the concrete has gone round in the drum
  let pipe = 0; // 0 out of sight, 1 above the funnel
  let clock = 0;
  let riding: number | null = null;

  const arrange = (): void => {
    const { angle, amount, slope, set } = s;
    const h = amount > 0.005 ? level(amount, slope) : -9;
    turned.value = angle;
    near.value = phases.cut * Math.PI;
    spiralGap.value = phases.cut * Math.PI * (1 - smooth(0.1, 0.6, phases.apart));
    // A hard lump goes round with the drum. When it gets soft again it swings back.
    const lying = Math.atan2(Math.sin(s.stuck), Math.cos(s.stuck)) * (set >= 1 ? 1 : smooth(0, 1, set));
    lump.value = lying;
    kit.setPhases(phases);
    for (const g of [drum, spiral, ring]) g.rotation.x = angle;
    body.rotation.x = lying;
    for (const r of rollers) r.rotation.x = -((angle * RO) / small) % (2 * Math.PI);

    const lit = 0.5 * set;
    for (const m of [mud, mudFace]) m.color.set('#A5A7A1').lerp(PALE, lit);

    const wide = ARC + 3;
    const long = Math.hypot(1, slope);
    for (let i = 0; i <= SLICES + 1; i++) {
      const a = (Math.max(0, i - 1) / SLICES) * LONG;
      const r = i ? radius(a) - 0.006 : 0;
      const y = clamp(h - slope * a, -r, r);
      const open = r > 0 ? Math.acos(clamp(-y / r, -1, 1)) : 0;
      for (let j = 0; j <= ARC; j++) {
        const b = mix(-open, open, j / ARC);
        const k = i * wide + j;
        bodyAt.setXYZ(k, -a, i ? -r * Math.cos(b) : clamp(h, -0.7, 0.7), r * Math.sin(b));
        if (i) bodyNormal.setXYZ(k, 0, -Math.cos(b), Math.sin(b));
        else bodyNormal.setXYZ(k, 1, 0, 0);
      }
      const half = r * Math.sin(open);
      for (const [j, z] of [[ARC + 1, half], [ARC + 2, -half]] as const) {
        const k = i * wide + j;
        bodyAt.setXYZ(k, -a, i ? y : clamp(h, -0.7, 0.7), z);
        bodyNormal.setXYZ(k, -slope / long, 1 / long, 0);
      }
    }
    bodyAt.needsUpdate = bodyNormal.needsUpdate = true;
    bodyMesh.visible = amount > 0.005;

    // What the cut shows: everything on the line z = 0 that is lower than the surface of the (turned) lump.
    const c = Math.cos(lying);
    const span = (a: number): P2 => {
      const r = radius(a) - 0.006;
      const y = h - slope * a;
      if (Math.abs(c) < 1e-3) return y > 0 ? [-r, r] : [-r, -r];
      return c > 0 ? [-r, clamp(y / c, -r, r)] : [clamp(y / c, -r, r), r];
    };
    for (let i = 0; i <= SLICES; i++) {
      const a = (i / SLICES) * LONG;
      const [lo, hi] = span(a);
      faceAt.setXYZ(i * 2, -a, lo, -0.002);
      faceAt.setXYZ(i * 2 + 1, -a, hi, -0.002);
    }
    faceAt.needsUpdate = true;
    faceMesh.visible = phases.cut > 0.9 && amount > 0.005;

    // Pebbles go round: along the wall with the spiral, back at the top.
    let [from0, to0] = [LONG, 0];
    for (let a = 0; a <= LONG; a += 0.1)
      if (h - slope * a > -radius(a) + 0.1) {
        from0 = Math.min(from0, a);
        to0 = a;
      }
    for (const [m, row] of pebbles.entries()) {
      for (let i = 0; i < PEBBLES / 2; i++) {
        const n = i * 2 + m;
        const q = Math.sqrt(0.03 + 0.93 * chance(n));
        const t = chance(n + 300) * 2 * Math.PI + (mixing * (1.2 - 0.5 * q)) / 1.1;
        const a = clamp(mix(from0, to0, 0.5 + 0.5 * q * square(Math.cos(t))), 0.03, LONG - 0.02);
        const [lo, hi] = [-radius(a) + 0.045, Math.min(radius(a) - 0.045, h - slope * a - 0.045)];
        const y = mix(lo, hi, 0.5 + 0.5 * q * square(Math.sin(t)));
        const grow = 0.024 + 0.03 * chance(n + 500);
        const [tx, ty] = [-a, y];
        // In a turned lump the cut goes through other stones: keep only those that lie inside it.
        const [from, to] = span(a);
        const seen = faceMesh.visible && hi > lo && ty > from + 0.02 && ty < to - 0.02;
        put(row, i, tx, ty, -0.004, seen ? grow : 0, seen ? grow * 0.85 : 0, seen ? 0.014 : 0, t);
      }
      row.instanceMatrix.needsUpdate = true;
    }

    // Red ends where the cut goes through the spirals.
    const first = ((wander(angle) % (PITCH / 2)) + PITCH / 2) % (PITCH / 2);
    const shown = phases.cut > 0.9 && phases.apart < 0.02;
    for (let i = 0; i < MARKS; i++) {
      const a = first + Math.floor(i / 2) * (PITCH / 2);
      const inDrum = shown && a > 0.14 && a < LONG - 0.06;
      const tall = blade(a);
      put(markRow, i, -a, (i % 2 ? 1 : -1) * (radius(a) - tall / 2), -0.006, inDrum ? 0.036 : 0, inDrum ? tall : 0, inDrum ? 0.012 : 0);
    }
    markRow.instanceMatrix.needsUpdate = true;

    const together = phases.apart < 0.02;
    raining.lay(together ? s.rain : [], 0.75, clock);
    leavingDrum.lay(together ? s.chute : [], 1.6, clock);

    slabMesh.scale.y = Math.max(0.001, DEPTH * (s.mould / LOAD));
    slabMesh.visible = s.mould > 0.004;
    // Where it lands, it first makes a heap.
    const landing = s.chute.some((p) => p.s > 0.8) ? 1 : 0;
    const heap = smooth(0, 0.4, s.mould) * (0.35 + 0.65 * landing) * (1 - 0.6 * smooth(2.5, LOAD, s.mould));
    pile.visible = s.mould > 0.02;
    pile.position.y = floor + slabMesh.scale.y - 0.02;
    pile.scale.set(0.75, 0.14 * heap + 0.001, 0.7);

    kit.put(silo, MX - 0.6, MY + 1.75 + 4.5 * (1 - smooth(0, 1, pipe)), 0);
    silo.visible = pipe > 0.01;
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    clock += dt;
    const before = s;
    s = advance(s, dt, on ? slide : 0.5, forgotten && on);
    const loading = s.coming > 0 || s.rain.length > 0;
    pipe = clamp(pipe + (loading ? dt / 0.8 : -dt / 0.8));
    if (s.set < 1) mixing += (s.angle - before.angle) * 0.55;
    const moves = !calm(s, forgotten && on) || pipe > 0;
    if (moves) arrange();
    return moves;
  };
  let waiting = 0;
  const waited = (dt: number): boolean => {
    // The pipe comes down first, then the concrete falls.
    if (waiting > 0 && riding === null) {
      waiting -= dt;
      pipe = clamp(pipe + dt / 0.8);
      if (waiting <= 0) s = refill(s);
      const held = pipe;
      step(dt);
      pipe = Math.max(pipe, held);
      arrange();
      return true;
    }
    return step(dt);
  };

  arrange();
  return {
    root,
    home: { direction: [1.6, 2.6, -8], target: [-0.75, 1.32, 0], size: [7.7, 3.3], apartZoom: 0.58, apartShift: [-0.1, 0.8, 0] },
    footprint: [3.6, 1.1],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      if (now) slide = 0.2;
      else {
        slide = 0.5;
        forgotten = false;
      }
    },
    input(control, value) {
      if (control === 'trommel') slide = clamp(value);
      if (control === 'laden' && value > 0.5 && waiting <= 0) waiting = 0.8;
    },
    value: (control) => (control === 'trommel' ? slide : 0),
    step: waited,
    setExperiment(now) {
      forgotten = now;
      if (now && s.amount < 1) s = { ...s, amount: START, coming: 0, rain: [] };
    },
    pathAt: (t, v: Vector3) => path(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        s = parked();
        slide = on ? 0.2 : 0.5;
        waiting = pipe = 0;
      } else {
        riding = t;
        forgotten = false;
        const angle = rideAngle(t);
        const gone = smooth(OUT, 1, t);
        const amount = START - 1.2 * gone;
        mixing = angle * 0.55;
        // Around the pebble others fall and slide the same way.
        const rain = t < 0.2 ? Array.from({ length: 13 }, (_, i) => ({ s: i / 13, v: 0.05 * smooth(0, 0.05, t + 0.03) * (1 - smooth(0.15, 0.2, t)) })) : [];
        const reach = clamp((t - OUT) / (DOWN - OUT) + 0.12);
        const chute = t > OUT - 0.02 ? Array.from({ length: 34 }, (_, i) => ({ s: i / 34, v: 0.006 })).filter((p) => p.s < reach) : [];
        s = { ...parked(), angle, amount, slope: rideSlope(t), rain, chute, mould: 0.15 + 1.05 * gone };
        pipe = 1 - smooth(0.15, 0.24, t);
      }
      arrange();
    },
  };
}
