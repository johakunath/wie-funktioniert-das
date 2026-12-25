import { BoxGeometry, BufferAttribute, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, Group, InstancedMesh, LinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, SRGBColorSpace, SphereGeometry, Vector3, type BufferGeometry, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BLADE, BLADES, BOARD, Camera, FOCAL, GAP, GROUND, PITCH, NEAR, FAR, PIXELS, RIDE, TOYS, WALL, bladeTurn, bright, ringTurn, shines, way, type Toy, type V3 } from './motion';

const SCALE = 0.15;
/** Height of the middle of the lens above the floor. */
const AXIS = 4.3;
/** The body: back, front, half its height, half its width. */
const [BACK, FRONT, TALL, WIDE] = [-3.3, 1.7, 3.95, 6.2];
const SKIN = 0.28;
const HOLE = 2.35;
const HINGE: P2 = [BACK - 0.1, -WIDE + 0.25];
const SCREEN: P2 = [6.4, 4.8];
const TURNS = (NEAR - FAR) / PITCH;

/** A camera, a duck, a house and a tree. The toys stand on the left, the picture wall is in the camera on the right. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut, chrome } = palette;
  root.scale.setScalar(SCALE);
  const silver = palette.shell('#D9D8D0', 0.38, 0.25, { clearcoat: 0.4 });
  const leather = palette.shell('#33464C', 0.85, 0);
  const barrel = palette.shell('#3A3F42', 0.4, 0.3, { clearcoat: 0.3 });
  const tubeSkin = palette.shell('#8C9599', 0.35, 0.55);
  const gold = palette.solid('#D8AE4C', 0.32, 0.7);
  const board = palette.solid('#2E6B52', 0.6);
  const wood = palette.solid('#C79B66', 0.75);
  const grass = palette.solid('#86996A', 0.95);
  const orange = palette.solid('#E08A2E', 0.55);
  const copperFoil = palette.solid('#C97F3D', 0.45, 0.35);
  const cell = palette.solid('#5D7F93', 0.45, 0.1, { clearcoat: 0.4 });
  const curtain = palette.solid('#24292C', 0.6, 0.2);
  const lensGlass = palette.solid('#CFE6EE', 0.03, 0, { transparent: true, opacity: 0.34, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02 });

  // --- the toys: the same shapes that the rays meet ----------------------------------------------------------------------------------
  const colours = new Map<string, MeshPhysicalMaterial>();
  const paint = (hex: string): MeshPhysicalMaterial => {
    if (!colours.has(hex)) colours.set(hex, palette.solid(hex, 0.62));
    return colours.get(hex)!;
  };
  const table = kit.piece('kiste', [0, 0, 0]);
  const [x0, x1, half] = BOARD;
  const top = AXIS + GROUND;
  kit.box([x1 - x0, top - 0.12, 2 * half], wood, table, [(x0 + x1) / 2, (top - 0.12) / 2, 0], 0.12);
  kit.box([x1 - x0 - 0.1, 0.12, 2 * half - 0.1], grass, table, [(x0 + x1) / 2, top - 0.06, 0], 0.04);
  for (const toy of TOYS) {
    const g = kit.piece(toy.id, [0, 0, 0]);
    const inner = new Group();
    g.add(inner);
    inner.rotation.y = toy.yaw;
    for (const { kind, at, size, colour } of toy.parts) {
      if (kind === 'ball') {
        const big = Math.max(...size) > 0.4;
        kit.add(new SphereGeometry(1, big ? 36 : 16, big ? 24 : 12).scale(...size), paint(colour), inner, at);
      } else if (kind === 'box') kit.box(size, paint(colour), inner, at, 0.04);
      else {
        const roof = kit.plate(shape([[-size[0] / 2, 0], [size[0] / 2, 0], [0, size[1]]]), size[2], paint(colour), inner, 0, 0.02);
        roof.position.set(...at);
      }
    }
    kit.put(g, toy.at[0], top, toy.at[2]);
  }

  // --- body --------------------------------------------------------------------------------------------------------------------------------
  const [far, near] = [kit.piece('gehaeuse', [-0.5, 0, 4]), kit.piece('gehaeuse', [-3.4, 0, -9.5])];
  const line: Corner[] = [[FRONT, TALL, 0.35], [BACK, TALL, 0.7], [BACK, -TALL, 0.5], [FRONT, -TALL, 0.35]];
  const c: Corner[] = [[FRONT, TALL, 0.35], [BACK, TALL, 0.7], [BACK, -TALL, 0.5], [FRONT, -TALL, 0.35], [FRONT, -TALL + SKIN], [BACK + SKIN, -TALL + SKIN, 0.3], [BACK + SKIN, TALL - SKIN, 0.45], [FRONT, TALL - SKIN]];
  const upright = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  /** A plate that stands across the light. Its shape is drawn in (-z, y). */
  const across = (outline: Corner[], thick: number, material: MeshPhysicalMaterial, parent: Object3D, x: number, ...holes: Corner[][]): Mesh => {
    const plate = kit.plate(shape(outline, ...holes), thick, material, parent, 0, 0.01);
    plate.quaternion.copy(upright);
    plate.position.x = x;
    return plate;
  };
  const arc = (r: number, from: number, to: number, n = 30): Corner[] => Array.from({ length: n + 1 }, (_, i): Corner => [r * Math.cos(mix(from, to, i / n)), r * Math.sin(mix(from, to, i / n))]);
  for (const [g, s] of [[far, 1], [near, -1]] as const) {
    const wall = kit.plate(shape(c), WIDE - SKIN, silver, g, 0, 0.012);
    wall.position.z = (s * (WIDE - SKIN)) / 2;
    const end = kit.plate(shape(line), SKIN, silver, g, 0, 0.06);
    end.position.z = s * (WIDE - SKIN / 2);
    // Front wall with half of the round opening.
    const H = TALL - SKIN;
    const W = -s * (WIDE - SKIN);
    const round = arc(HOLE, Math.PI / 2, s > 0 ? 1.5 * Math.PI : -Math.PI / 2);
    across([[0, H], [W, H], [W, -H], [0, -H], ...round.reverse()], SKIN, silver, g, FRONT - SKIN / 2);
    // Leather round the middle.
    kit.box([0.06, 5.1, WIDE - 0.2], leather, g, [BACK - 0.02, -0.3, (s * (WIDE - 0.1)) / 2], 0.02);
    across([[-s * 0.02, 2.3], [-s * (WIDE - 0.1), 2.3], [-s * (WIDE - 0.1), -2.9], [-s * 0.02, -2.9], [-s * 0.02, -2.66], ...arc(2.66, s > 0 ? 1.5 * Math.PI : -Math.PI / 2, Math.PI / 2).slice(1, -1), [-s * 0.02, 2.3]], 0.05, leather, g, FRONT + 0.015);
    kit.box([4.4, 5.1, 0.06], leather, g, [(BACK + FRONT) / 2, -0.3, s * (WIDE + 0.01)], 0.02);
    // Eye for the strap.
    kit.bar('z', 0.16, 0.3, steel, g, [-0.8, 3.2, s * (WIDE + 0.12)], 16);
  }
  // Red where it is cut.
  kit.face(shape(c), cut, far, -0.005);
  for (const s of [-1, 1]) kit.face(shape([[FRONT - SKIN, s * HOLE], [FRONT, s * HOLE], [FRONT, s * (TALL - SKIN)], [FRONT - SKIN, s * (TALL - SKIN)]]), cut, far, -0.005);
  // Grip for the hand, with the button on top.
  const grip = kit.plate(shape([[0, 3.55, 0.3], [1.5, 3.3, 0.7], [1.5, -3.6, 0.7], [0, -3.7, 0.2]]), 2.7, leather, far, 0, 0.12);
  grip.position.set(FRONT, 0, 4.6);
  for (const [z, r, tall] of [[3.4, 0.75, 0.42], [-3.6, 0.95, 0.5]]) {
    const g = z > 0 ? far : near;
    kit.turned('y', [[0, 0], [0, r], [tall - 0.08, r], [tall, r - 0.08], [tall, 0]], barrel, g, [-0.9, TALL, z], 36);
    for (let i = 0; i < 20; i++) kit.box([0.07, tall - 0.12, 0.07], barrel, g, [-0.9 + r * Math.cos((i * Math.PI) / 10), TALL + tall / 2, z + r * Math.sin((i * Math.PI) / 10)], 0);
  }
  kit.box([1.9, 0.16, 1.7], steelDark, far, [-0.7, TALL + 0.07, 0.9], 0.04);
  const button = kit.piece('ausloeser', [0, 2.6, 4]);
  kit.turned('y', [[-0.4, 0], [-0.4, 0.2], [0.05, 0.2], [0.05, 0.52], [0.2, 0.52], [0.28, 0.44], [0.3, 0]], orange, button, [0, 0, 0], 32);
  kit.turned('y', [[TALL - 0.02, 0.6], [TALL - 0.02, 0.78], [TALL + 0.14, 0.76], [TALL + 0.14, 0.6]], steel, far, [0.55, 0, 4.7], 32);

  // --- lens tube, ring, glasses ---------------------------------------------------------------------------------------------------------------
  const [fixed, fixedNear] = [kit.piece('objektiv', [2.6, 0, 4]), kit.piece('objektiv', [0.4, 0, -10])];
  kit.halves([[FRONT - 0.02, HOLE], [FRONT - 0.02, HOLE + 0.42], [FRONT + 0.45, HOLE + 0.42], [FRONT + 0.5, HOLE + 0.24], [4.2, HOLE + 0.24], [4.2, HOLE + 0.02], [FRONT + 0.3, HOLE + 0.02]], barrel, fixed, fixedNear, cut, 56);
  const [tube, tubeNear] = [kit.piece('objektiv', [4.6, 9, 1.5]), kit.piece('objektiv', [4.6, 9, -3])];
  const R = 1.92;
  kit.halves([[-2, R + 0.14], [-2, R + 0.38], [1.5, R + 0.38], [1.55, R + 0.3], [1.55, R + 0.05], [1.05, R], [0.92, R - 0.14], [0.86, R], [0.24, R], [0.18, R - 0.05], [-0.18, R - 0.05], [-0.24, R], [-0.86, R], [-0.92, R - 0.14], [-1.05, R]], tubeSkin, tube, tubeNear, cut, 56);
  const gap = { value: 0 };
  const turned = { value: 0 };
  const rubber = palette.wedge(palette.shell('#2B2F31', 0.8, 0, { side: 2 }), { angle: gap, turn: turned });
  const stripe = palette.wedge(palette.shell('#F0EFE8', 0.6, 0, { side: 2 }), { angle: gap, turn: turned });
  const ring = kit.piece('schaerfering', [1.6, 0, -4.6]);
  const RR = HOLE + 0.5;
  kit.turned('x', [[2.35, RR - 0.22], [2.35, RR], [2.4, RR + 0.04], [4, RR + 0.04], [4.05, RR], [4.05, RR - 0.22]], rubber, ring, [0, 0, 0], 72);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    kit.add(new BoxGeometry(1.15, 0.16, 0.2).rotateX(-a).translate(3.4, (RR + 0.06) * Math.cos(a), -(RR + 0.06) * Math.sin(a)), rubber, ring);
  }
  // Marks to read how far it has turned.
  for (const [i, a] of [-0.35, 0, 0.55, 1.3, 2.3, 3.2].entries()) kit.add(new BoxGeometry(i === 1 ? 0.3 : 0.2, 0.03, 0.07).translate(2.6, RR + 0.045, 0).rotateX(-a), stripe, ring);

  /** Both faces are parts of a ball. Its radius follows from the focal length and glass that bends like window glass. */
  const curve = FOCAL;
  const bulge = (y: number): number => curve - Math.sqrt(curve * curve - y * y);
  const lensLine: P2[] = [];
  for (let i = 0; i <= 14; i++) lensLine.push([-0.33 + bulge((i / 14) * (R - 0.02)), (i / 14) * (R - 0.02)]);
  for (let i = 14; i >= 0; i--) lensLine.push([0.33 - bulge((i / 14) * (R - 0.02)), (i / 14) * (R - 0.02)]);
  const lenses = [kit.piece('linse', [11.5, 9, 0]), kit.piece('linse', [-1.2, 9, 0])];
  for (const g of lenses) {
    const body = kit.turned('x', lensLine, lensGlass, g, [0, 0, 0], 56);
    body.renderOrder = 6;
    body.castShadow = false;
    body.userData.moves = true;
    kit.turned('x', [[-0.05, R - 0.06], [-0.05, R], [0.05, R], [0.05, R - 0.06], [-0.05, R - 0.06]], steel, g, [0, 0, 0], 56);
  }

  // --- the hole -----------------------------------------------------------------------------------------------------------------------------------
  const DEG = Math.PI / 180;
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const g = kit.piece('blende', [8.6, 9, 0]);
    const a = (i * 2 * Math.PI) / BLADES;
    const [pu, py] = [BLADE.pin * Math.cos(a), BLADE.pin * Math.sin(a)];
    const ringPart: Corner[] = [...arc(R - 0.07, a - 7 * DEG, a + 118 * DEG, 22), ...arc(BLADE.inner, a - 7 * DEG, a + 118 * DEG, 22).reverse()];
    across(ringPart.map(([u, y]): Corner => [u - pu, y - py]), 0.022, i % 2 ? steelDark : curtain, g, 0);
    kit.bar('x', 0.07, 0.07, chrome, g, [0, 0, 0], 12);
    return { g, y: py, z: -pu, x: (i - (BLADES - 1) / 2) * 0.026 };
  });

  // --- shutter: two curtains of slats --------------------------------------------------------------------------------------------------------------
  const frame = kit.piece('verschluss', [0, 9, 0]);
  const [fw, fh] = [WALL[0] / 2 + 0.12, WALL[1] / 2 + 0.12];
  for (const x of [0.32, 0.86]) across([[-3, 2.95, 0.2], [3, 2.95, 0.2], [3, -2.95, 0.2], [-3, -2.95, 0.2]], 0.06, steelDark, frame, x, [[-fw, fh], [fw, fh], [fw, -fh], [-fw, -fh]]);
  for (const z of [-2.9, 2.9]) kit.box([0.5, 5.8, 0.12], steelDark, frame, [0.59, 0, z], 0.02);
  const SLATS = 4;
  const slat = (2 * fh) / SLATS;
  const slats = [1, -1].flatMap((side) =>
    Array.from({ length: SLATS }, (_, k) => {
      const g = kit.piece('verschluss', [0, 9, 0]);
      kit.box([0.035, slat + 0.12, 2 * fw + 0.5], curtain, g, [0, 0, 0], 0);
      kit.box([0.045, 0.05, 2 * fw + 0.5], steel, g, [0, (-side * (slat + 0.12)) / 2, 0], 0);
      return { g, side, k };
    }),
  );

  // --- picture wall, board, battery, card ------------------------------------------------------------------------------------------------------------
  const texture = (): DataTexture => {
    const map = new DataTexture(new Uint8Array(PIXELS[0] * PIXELS[1] * 4), ...PIXELS);
    map.colorSpace = SRGBColorSpace;
    map.magFilter = map.minFilter = LinearFilter;
    return map;
  };
  const [onWall, onScreen] = [texture(), texture()];
  const lit = (map: DataTexture): MeshPhysicalMaterial => palette.solid('#000000', 0.25, 0, { emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 1, clearcoat: 0.5 });
  const [wallSkin, screenSkin] = [lit(onWall), lit(onScreen)];
  const flipped = (geometry: PlaneGeometry, u: boolean, v: boolean): BufferGeometry => {
    const uv = geometry.getAttribute('uv') as BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u ? 1 - uv.getX(i) : uv.getX(i), v ? 1 - uv.getY(i) : uv.getY(i));
    return geometry;
  };
  const sensor = kit.piece('sensor', [-5, 9, 0]);
  kit.box([0.22, WALL[1] + 0.9, WALL[0] + 0.9], black, sensor, [-0.13, 0, 0], 0.05);
  kit.box([0.12, WALL[1] + 1.5, WALL[0] + 1.5], board, sensor, [-0.3, 0, 0], 0.03);
  for (let i = 0; i < 18; i++) for (const s of [-1, 1]) kit.box([0.04, 0.22, 0.1], gold, sensor, [-0.03, s * (WALL[1] / 2 + 0.24), (i - 8.5) * 0.25], 0);
  // Row 0 of the picture is the bottom of the wall, column 0 its near edge.
  const wallFace = kit.add(flipped(new PlaneGeometry(...[WALL[0], WALL[1]] as const), true, false), wallSkin, sensor, [0.004, 0, 0], [0, Math.PI / 2, 0]);
  const chips = kit.piece('prozessor', [-7.6, 9, 0]);
  kit.box([0.12, 6.4, 10.2], board, chips, [-1.5, 0, 0.1], 0.03);
  for (const [y, z, h, w] of [[0.7, -3.9, 1.7, 1.7], [-1.5, -4.2, 0.9, 1.2], [2.3, -3.6, 0.6, 1.6], [2.4, 3.6, 0.8, 1.2]]) kit.box([0.2, h, w], black, chips, [-1.36, y, z], 0.03);
  kit.box([0.03, 1.1, 1.1], steelDark, chips, [-1.25, 0.7, -3.9], 0.01);
  for (let i = 0; i < 9; i++) {
    for (const s of [-1, 1]) kit.box([0.05, 0.08, 0.2], gold, chips, [-1.43, 0.7 + (i - 4) * 0.18, -3.9 + s * 0.94], 0);
    kit.box([0.04, 0.05, 1.5], gold, chips, [-1.44, 0.2 + i * 0.12, -2.2], 0);
  }
  const power = kit.piece('akku', [-6, -1, 5]);
  kit.box([1.5, 5.6, 1.9], cell, power, [2.1, -0.35, 4.6], 0.12);
  kit.box([1.52, 0.5, 1.92], orange, power, [2.1, 2.1, 4.6], 0.1);
  for (const z of [-0.5, 0, 0.5]) kit.box([0.5, 0.05, 0.25], gold, power, [2.1, 2.47, 4.6 + z], 0);
  const card = kit.piece('speicherkarte', [-5.4, 1.4, 5]);
  kit.box([0.24, 2.4, 1.9], steelDark, card, [-2.4, -1, 4.4], 0.06);
  kit.box([0.26, 1.1, 1.5], orange, card, [-2.4, -1.2, 4.4], 0.03);

  // --- display -----------------------------------------------------------------------------------------------------------------------------------------
  const display = kit.piece('display', [-3.2, 0, 2]);
  const [SW, SH] = SCREEN;
  const [DX, DZ] = [HINGE[0] - 0.35 - SW / 2 - 0.35, HINGE[1]];
  kit.box([SW + 0.8, SH + 0.9, 0.5], black, display, [DX, 0, DZ], 0.14);
  kit.box([0.5, 1.5, 0.42], steelDark, display, [HINGE[0] - 0.12, 1.6, DZ], 0.08);
  kit.box([0.5, 1.5, 0.42], steelDark, display, [HINGE[0] - 0.12, -1.6, DZ], 0.08);
  const screenFace = kit.add(flipped(new PlaneGeometry(SW, SH), true, true), screenSkin, display, [DX, 0, DZ - 0.257], [0, Math.PI, 0]);
  const photoLine = palette.solid('#FFFFFF', 0.5, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.9 });
  const edges = [[SW, 0.12, 0, SH / 2 - 0.06], [SW, 0.12, 0, -SH / 2 + 0.06], [0.12, SH, SW / 2 - 0.06, 0], [0.12, SH, -SW / 2 + 0.06, 0]].map(([w, h, x, y]) => {
    const edge = kit.box([w, h, 0.02], photoLine, display, [DX + x, y, DZ - 0.265], 0);
    edge.userData.moves = true;
    return edge;
  });
  for (const m of [wallFace, screenFace]) {
    m.userData.moves = true;
    m.castShadow = false;
  }
  const cable = kit.piece('kabel', [-3, -1.6, 0]);
  const band = new CatmullRomCurve3([[-1.35, -1.6, -4.2], [-1.2, -1.75, -4.9], [-1.9, -1.8, -5.5], [HINGE[0] + 0.3, -1.65, DZ + 0.1], [HINGE[0] - 0.3, -1.6, DZ + 0.05]].map((p) => new Vector3(...(p as P3))));
  // A flat band: two skins that look both ways.
  const rows = band.getPoints(36).map((p): P3[] => [-0.42, 0, 0.42].map((y): P3 => [p.x, p.y + y, p.z]));
  for (const flip of [false, true]) kit.loft(rows, copperFoil, cable, flip);

  for (const g of [near, fixedNear, tubeNear]) kit.lid(g, [0, 0, g === near ? -4 : -2.5]);
  kit.bake();

  // --- light ----------------------------------------------------------------------------------------------------------------------------------------------
  const HOLES = [-0.92, -0.46, 0, 0.46, 0.92];
  const beamSkin = palette.solid('#FFFFFF', 0.6, 0, { transparent: true, opacity: 0.9 });
  const beams = new InstancedMesh(new CylinderGeometry(1, 1, 1, 6, 1), beamSkin, 2 * HOLES.length * 3);
  beams.castShadow = beams.receiveShadow = false;
  beams.frustumCulled = false;
  [new Color('#F59A00'), new Color('#00806B')].forEach((colour, side) => {
    for (let i = 0; i < HOLES.length * 3; i++) beams.setColorAt(side * HOLES.length * 3 + i, colour);
  });
  root.add(beams);

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------
  let camera = new Camera();
  let mine = camera;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let lookedAt: Toy['id'] = 'ente';
  let seen = '';
  /** The upper and the lower point that the drawn rays come from. */
  const ends: Record<Toy['id'], [V3, V3]> = {
    ente: [[15.9, GROUND + 3.2, 0.5], [15.45, GROUND + 0.6, 0.6]],
    haus: [[21.8, GROUND + 5.15, -1.5], [20.95, GROUND + 0.3, -4.8]],
    baum: [[27.2, GROUND + 8, 4.4], [27.2, GROUND + 0.3, 4.2]],
  };
  const [from, to, matrix, spin, size, UP] = [new Vector3(), new Vector3(), new Matrix4(), new Quaternion(), new Vector3(), new Vector3(0, 1, 0)];
  const X = new Vector3(1, 0, 0);

  const rays = (): void => {
    const show = smooth(0.35, 0.9, phases.cut) * (1 - smooth(0, 0.25, phases.apart)) * (riding === null ? 1 : 0.6);
    beams.visible = show > 0.01;
    if (!beams.visible) return;
    beamSkin.opacity = 0.9 * show;
    const { v, hole } = camera;
    const w = way(v, camera.away < 0.5);
    ends[lookedAt].forEach(([x, y, z], side) => {
      const reach = w.front[0] + (x - v - GAP) * w.slope[0];
      const drift = w.front[1] + (x - v - GAP) * w.slope[1];
      HOLES.forEach((h, i) => {
        const a = h * hole;
        const [py, pz] = [(y - drift * a) / reach, z / reach];
        const at: P3[] = [
          [x, y, z],
          [v + GAP, w.front[0] * py + w.front[1] * a, w.front[0] * pz],
          [v - GAP, w.rear[0] * py + w.rear[1] * a, w.rear[0] * pz],
          [0.02, py, pz],
        ];
        // What misses the wall ends at its edge.
        const lost = Math.abs(py) > WALL[1] / 2 + 0.6;
        for (let k = 0; k < 3; k++) {
          from.set(...at[k]);
          to.set(...at[k + 1]);
          const long = from.distanceTo(to);
          size.set(0.028, lost && k === 2 ? 0.0001 : long, 0.028);
          spin.setFromUnitVectors(UP, to.clone().sub(from).normalize());
          matrix.compose(from.add(to).multiplyScalar(0.5).setY(from.y + AXIS), spin, size);
          beams.setMatrixAt((side * HOLES.length + i) * 3 + k, matrix);
        }
      });
    });
    beams.instanceMatrix.needsUpdate = true;
  };

  const arrange = (): void => {
    const { v, hole, away } = camera;
    for (const g of [far, near, fixed, fixedNear, frame, sensor, chips, power, card, display, cable]) kit.put(g, 0, AXIS);
    kit.put(tube, v, AXIS);
    kit.put(tubeNear, v, AXIS);
    kit.put(button, 0.55, AXIS + TALL + 0.24 - 0.22 * camera.press, 4.7);
    // The glasses come out at the front and stand beside the camera.
    lenses.forEach((g, i) => {
      const own = v + (i ? -GAP : GAP);
      if (i === 0) {
        const [out, down] = [smooth(0, 0.5, away), smooth(0.4, 1, away)];
        kit.put(g, mix(mix(own, 9.4, out), 9.2, down), mix(AXIS, R + 0.02, down), mix(0, -4.6, down));
        g.scale.setScalar(1);
      } else {
        const there = away > 0.5;
        kit.put(g, there ? 8 : own, there ? R + 0.02 : AXIS, there ? -5.4 : 0);
        g.scale.setScalar(Math.max(0.01, there ? smooth(0.5, 0.9, away) : 1 - smooth(0.1, 0.5, away)));
      }
    });
    const turn = bladeTurn(hole);
    for (const b of blades) {
      kit.put(b.g, v + b.x, AXIS + b.y, b.z);
      b.g.quaternion.setFromAxisAngle(X, turn);
    }
    turned.value = ringTurn(v);
    kit.put(ring, 0, AXIS);
    ring.quaternion.setFromAxisAngle(X, turned.value);
    gap.value = Math.PI * smooth(0, 0.6, phases.cut) * (1 - smooth(0, 0.4, phases.apart));
    const closed = camera.curtains;
    for (const { g, side, k } of slats) {
      const c = closed[side > 0 ? 0 : 1];
      // Folded up they hide behind each other above and below the window.
      const y = side * (fh + slat / 2 + 0.1) - side * c * (slat * (k + 1) + 0.1);
      kit.put(g, 0.42 + (side > 0 ? 0 : 0.22) + k * 0.045, AXIS + y);
    }
    kit.setPhases(phases);
    rays();
    const shows = camera.shown > 0;
    for (const edge of edges) edge.visible = shows && camera.on;
    screenSkin.emissiveIntensity = !camera.on || (camera.dark && !shows) ? 0 : 1.02 * (shows ? 1 : shines(hole));
    wallSkin.emissiveIntensity = 0.92 * bright(hole) * (1 - Math.min(1, closed[0] + closed[1]) * 0.9);
  };

  /** Which photo belongs on the display, 0 for what the camera sees now. */
  const photo = (): number => (camera.shown > 0 ? camera.photos : 0);
  let displayed = 0;
  const pictures = (): void => {
    const { data } = camera.picture;
    displayed = photo();
    (onWall.image.data as Uint8Array).set(data);
    (onScreen.image.data as Uint8Array).set(camera.shown > 0 ? camera.photo : data);
    onWall.needsUpdate = onScreen.needsUpdate = true;
  };

  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    camera.step(dt);
    if (camera.fresh || photo() !== displayed) pictures();
    const now = [camera.v, camera.hole, camera.away, camera.click, camera.press, camera.on, lookedAt, camera.picture.rays, photo()].join('|');
    if (now === seen) return !camera.calm;
    seen = now;
    arrange();
    return true;
  };
  // The first look, so that the wall is not empty before anything moves.
  camera.picture.pass(camera.v, camera.hole, true);
  pictures();
  arrange();

  // --- the ride -----------------------------------------------------------------------------------------------------------------------------------------------
  const spot = (v: number): { path: Vector3[]; at: number[] } => {
    const [x, y, z] = ends.ente[0];
    const w = way(v);
    const reach = w.front[0] + (x - v - GAP) * w.slope[0];
    const [py, pz] = [y / reach, z / reach];
    const path: P3[] = [
      [x - 0.35, y, z - 0.25],
      [v + GAP, w.front[0] * py, w.front[0] * pz],
      [v - GAP, w.rear[0] * py, w.rear[0] * pz],
      [0.12, py, pz],
      [-0.1, py + 0.1, -2.95],
      [-1.05, 0.7, -3.9],
      [-1.1, -1.5, -4.6],
      [HINGE[0] + 0.2, -1.65, DZ - 0.35],
      [DX + SW / 2 - 0.1, -1.4, DZ - 0.4],
      [DX + (pz / WALL[0]) * SW, (-py / WALL[1]) * SH, DZ - 0.4],
    ];
    return { path: path.map((p) => new Vector3(...p).setY(p[1] + AXIS)), at: [0, RIDE.lens, RIDE.lens + 0.05, RIDE.wall, RIDE.wall + 0.07, RIDE.board, RIDE.board + 0.06, RIDE.board + 0.12, RIDE.board + 0.17, 1] };
  };
  const place = (s: number, target: Vector3): Vector3 => {
    const { path, at } = spot(camera.v);
    let i = 0;
    while (i < at.length - 2 && s > at[i + 1]) i++;
    return target.lerpVectors(path[i], path[i + 1], clamp((s - at[i]) / (at[i + 1] - at[i])));
  };

  return {
    root,
    home: { direction: [5.4, 4.2, -9], target: [10.5 * SCALE, 5 * SCALE, 0], size: [43 * SCALE, 15 * SCALE], apartZoom: 0.12, apartShift: [-0.55, 0.62, 0], cutZoom: -0.37, cutShift: [-1.02, 0.02, 0] },
    footprint: [34 * SCALE, 16 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      camera.on = on;
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'schaerfe') camera.focus = clamp(value / TURNS);
      if (control === 'loch') camera.open = clamp(value);
      if (control === 'klick' && value) camera.shoot();
    },
    value: (control) => (control === 'schaerfe' ? camera.focus * TURNS : camera.open),
    step,
    setExperiment(on) {
      camera.without = on;
      if (on) camera.open = Math.max(camera.open, 0.8);
    },
    sound: () => ({ tones: [], hiss: 0, knock: { count: camera.clicks, hz: 1900, power: 0.6 } }),
    tap(part) {
      const toy = TOYS.find((t) => t.id === part);
      if (toy) {
        lookedAt = toy.id;
        camera.sharpen(toy.id);
      }
      if (part === 'ausloeser') {
        camera.on = true;
        camera.shoot();
      }
    },
    pathAt: (s, target) => place(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) camera = mine;
      } else if (riding === null) {
        mine = camera;
        camera = new Camera();
        camera.on = true;
        camera.clicks = mine.clicks;
        lookedAt = 'ente';
        while (!camera.picture.done) camera.picture.pass(camera.v, camera.hole, true);
      }
      riding = s;
      seen = '';
      pictures();
      arrange();
    },
  };
}
