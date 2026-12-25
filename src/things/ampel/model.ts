import { CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, Path, Quaternion, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import { meshed, toothed } from '../../engine/teeth';
import type { Phases, ThingModel } from '../../engine/types';
import { CAMS, CAR, CROSSING, Crossing, DISC, HOME, LAMPS, LAP, LINE, RIDE, RING, ROUND, STAR, TEETH, height, lane, rideRound, type Lamp } from './motion';

const SCALE = 0.019;
/** Cabinet, drum in it, and where each disc sits on the shaft. */
const BOX = { x0: -84, x1: -8, z0: -15, z1: 23, top: 92 };
const SHAFT = { y: 36, z: 3 };
const PLACE: Record<Lamp, number> = { autoRot: -16, autoGelb: -24, autoGruen: -32, fussRot: -42, fussGruen: -50 };
const HOME_X = -59;
/** Lever above each disc: roller, pivot behind it, contact in front of it. */
const ROLL = 1.3;
const PIVOT = { y: SHAFT.y + DISC.r + 3.6, z: 17 };
const TOUCH = { y: SHAFT.y + DISC.r + 6.4, z: -8 };
const WHEEL = { x: -67, r: 11.4 };
const STEP = WHEEL.r / TEETH.drum;
const PINION = { r: STEP * TEETH.motor, y: SHAFT.y - WHEEL.r - STEP * TEETH.motor };
const GUARD = { x: -37, y: 66, z: 6 };
const MAST = { x: 14, z: 6, r: 3.4, top: 160 };
const HEAD = { y: 127, z: -11 };
const SMALL = { x: 25, y: 84 };
const BUTTON = { x: 19.2, y: 48 };
const LENS = 8.4;
/** The three chambers of the big head from top to bottom, the two of the small one. */
const ROOM: Record<Lamp, number> = { autoRot: 20, autoGelb: 0, autoGruen: -20, fussRot: 9.5, fussGruen: -9.5 };
const COLOUR: Record<Lamp, string> = { autoRot: '#FF3B2A', autoGelb: '#FFB21C', autoGruen: '#23D07C', fussRot: '#FF3B2A', fussGruen: '#23D07C' };
/** On the discs a softer red, so that it is not taken for a cut. */
const TONE: Record<Lamp, string> = { ...COLOUR, autoRot: '#F2705C', fussRot: '#F2705C' };
const PEARLS = 22;

/** A traffic light with its cabinet, beside a small model road. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black, chrome } = palette;
  root.scale.setScalar(SCALE);
  const cabinet = palette.shell('#8FA3A6', 0.5, 0.1);
  const board = palette.shell('#DAD7CB', 0.8);
  const pole = palette.shell('#7E8E92', 0.42, 0.5, { side: DoubleSide });
  const housing = palette.shell('#2F3A3E', 0.6, 0, { side: DoubleSide });
  const asphalt = palette.solid('#4C5458', 0.95);
  const paving = palette.solid('#C9C4B6', 0.9);
  const paint = palette.solid('#F2F1EA', 0.8);
  const lawn = palette.solid('#7E9A62', 0.95);
  const brass = palette.solid('#C9A04A', 0.3, 0.8);
  const copper = palette.solid('#B8713F', 0.35, 0.8);
  const bakelite = palette.solid('#5B3B2A', 0.45);
  const cream = palette.solid('#EFE8D6', 0.5);
  const mirror = palette.solid('#DDE3E5', 0.16, 0.9, { side: DoubleSide });
  const sheath = palette.solid('#3B4448', 0.6);
  const yellow = palette.shell('#E9B72F', 0.45);
  const wood = palette.solid('#D9A066', 0.55);
  const rubber = palette.solid('#24292B', 0.85);
  const pane = palette.solid('#BFD9DF', 0.1, 0.2);
  const piece = kit.piece.bind(kit);
  const moving = <T extends Mesh>(mesh: T, order = 0): T => {
    mesh.userData.moves = true;
    mesh.renderOrder = order;
    return mesh;
  };
  const curve = (points: P3[]): CatmullRomCurve3 => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  /** Flat part with an outline seen from above, x and z. */
  const slab = (outline: Shape, y: number, high: number, material: MeshPhysicalMaterial, parent: Object3D, bevel = 0.2): Mesh => {
    const g = new ExtrudeGeometry(outline, { depth: high - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 20 });
    g.rotateX(Math.PI / 2);
    g.translate(0, y + high - bevel, 0);
    return kit.add(g, material, parent);
  };
  /** Thick outline on an axis along x: discs and wheels. The corners are [y, z]. */
  const wheel = (corners: Corner[], thick: number, material: MeshPhysicalMaterial, parent: Object3D, x = 0, hole = 0): Mesh => {
    const s = shape(corners);
    if (hole) s.holes.push(new Path().absarc(0, 0, hole, 0, 2 * Math.PI, true) as Path);
    const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 20 });
    g.translate(0, 0, -thick / 2);
    // Outline plane to y and z: first corner value up, second away from the viewer.
    g.applyMatrix4(new Matrix4().set(0, 0, 1, x, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    return kit.add(g, material, parent);
  };

  // --- model road -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const road = piece('strasse', [0, -14, 0]);
  const ring = (wide: number): Corner[] => {
    const all: Corner[] = [];
    for (let i = 0; i < 180; i++) {
      const { x, z, way } = lane((i / 180) * LAP);
      all.push([x + Math.sin(way) * wide, z - Math.cos(way) * wide]);
    }
    return all;
  };
  const [side, inner] = [15.5, -15.5];
  const plate: Corner[] = [[-126, -76], [104, -76], [104, 78], [-126, 78]];
  slab(shape(plate), -10, 8.4, lawn, road, 0.6);
  // Trench for the cables from the cabinet to the mast.
  const trench = { x0: -14, x1: 19, z0: 1, z1: 11, floor: -8 };
  slab(shape(ring(side), ring(inner).reverse()), -1.6, 1.7, asphalt, road, 0.05);
  slab(shape(ring(inner - 0.4), [[trench.x0, trench.z0], [trench.x1, trench.z0], [trench.x1, trench.z1], [trench.x0, trench.z1]]), -1.6, 2.6, paving, road, 0.2);
  slab(shape([[RING.x1 + 17, -12], [102, -12], [102, 34], [RING.x1 + 17, 34]]), -1.6, 2.6, paving, road, 0.2);
  // Line where the cars stop, and the crossing between two dashed lines.
  const z = (s: number): number => lane(s).z;
  kit.box([27, 0.3, 2.4], paint, road, [RING.x1, 0.2, z(LINE) + 1.6], 0.05);
  for (const s of [CROSSING.from, CROSSING.to]) for (let i = 0; i < 6; i++) kit.box([3, 0.3, 1.2], paint, road, [RING.x1 - 12.5 + i * 5, 0.2, z(s)], 0.05);
  const lidOfTrench = piece('strasse', [0, 10, 0]);
  slab(shape([[trench.x0, trench.z0], [trench.x1, trench.z0], [trench.x1, trench.z1], [trench.x0, trench.z1]]), -0.1, 1.1, paving, lidOfTrench, 0.1);
  kit.lid(lidOfTrench, [0, 16, 0]);
  const ditch = piece('strasse', [0, -14, 0]);
  kit.box([trench.x1 - trench.x0, 0.3, trench.z1 - trench.z0], sheath, ditch, [(trench.x0 + trench.x1) / 2, -1.5, (trench.z0 + trench.z1) / 2], 0.02);

  // --- cabinet ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const back: P3 = [0, 0, 34];
  const box = piece('kasten', back);
  const [wide, mid] = [BOX.x1 - BOX.x0, (BOX.x0 + BOX.x1) / 2];
  const deep = BOX.z1 - BOX.z0;
  const depth = (BOX.z0 + BOX.z1) / 2;
  kit.box([1.6, BOX.top - 2, deep], cabinet, box, [BOX.x0 + 0.8, BOX.top / 2, depth], 0.4);
  kit.box([wide, BOX.top - 2, 1.4], board, box, [mid, BOX.top / 2, BOX.z1 - 0.7], 0.2);
  kit.box([wide, 4, deep], cabinet, box, [mid, 3, depth], 0.4);
  kit.box([wide + 5, 3, deep + 6], cabinet, box, [mid, BOX.top + 0.4, depth], 1);
  kit.face(shape([[BOX.x0, 1], [BOX.x1, 1], [BOX.x1, 5.2], [BOX.x0 + 1.7, 5.2], [BOX.x0 + 1.7, BOX.top - 2.6], [BOX.x1, BOX.top - 2.6], [BOX.x1, BOX.top - 1], [BOX.x0, BOX.top - 1]]), cut, box, BOX.z0 - 0.03);
  // The same edge on the left side, where the wall comes off as well.
  const edge = shape([[-BOX.z0, 1], [-BOX.z1, 1], [-BOX.z1, BOX.top - 1], [-BOX.z0, BOX.top - 1], [-BOX.z0, BOX.top - 2.6], [-BOX.z1 + 1.5, BOX.top - 2.6], [-BOX.z1 + 1.5, 5.2], [-BOX.z0, 5.2]]);
  kit.add(new ShapeGeometry(edge).rotateY(Math.PI / 2), cut, box, [BOX.x1 + 0.03, 0, 0]);
  const wallLeft = piece('kasten', [0, 0, 70]);
  kit.box([1.6, BOX.top - 2, deep + 1.8], cabinet, wallLeft, [BOX.x1 + 0.86, BOX.top / 2, depth - 0.9], 0.4);
  kit.lid(wallLeft, [26, 0, 0]);
  const doors = piece('kasten', [-60, 0, -20]);
  for (const s of [-1, 1]) {
    kit.box([wide / 2 - 0.5, BOX.top - 3, 1.6], cabinet, doors, [mid + s * (wide / 4), BOX.top / 2, BOX.z0 - 0.9], 0.5);
    for (let i = 0; i < 5; i++) kit.box([20, 0.9, 0.8], steelDark, doors, [mid + s * (wide / 4), 14 + i * 2.4, BOX.z0 - 1.9], 0.2);
  }
  kit.bar('y', 0.8, 8, black, doors, [mid - 3, 50, BOX.z0 - 2.6], 16);
  kit.lid(doors, [0, 0, -26]);

  // --- drum: shaft, discs, wheel -------------------------------------------------------------------------------------------------------------------------------------------------
  /** Outline of a disc. The place that is on top at second `s` of the round sits at angle -s. */
  const cam = (raised: [number, number][], turned: number, from = 0, to = ROUND): Corner[] => {
    const all: Corner[] = [];
    const n = Math.round(((to - from) / ROUND) * 240);
    for (let i = 0; i <= n; i++) {
      const s = mix(from, to, i / n);
      if (to - from === ROUND && i === n) break;
      const r = DISC.r + turned + DISC.high * height(raised, s);
      const a = (-s / ROUND) * 2 * Math.PI;
      all.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return all;
  };
  const far: P3 = [0, 0, -34];
  const shaft = piece('walze', far);
  kit.bar('x', 1.6, 66, steel, shaft, [-41, 0, 0], 24);
  const discs = LAMPS.map((lamp) => {
    const disc = piece('scheibe', far);
    wheel(cam(CAMS[lamp], 0), 2.2, cream, disc);
    kit.bar('x', 3, 4.4, brass, disc, [0, 0, 0], 28);
    // The raised part wears the colour of its lamp.
    const tone = palette.solid(TONE[lamp], 0.5);
    for (const [from, to] of CAMS[lamp]) {
      const outer = cam(CAMS[lamp], 0.04, from, to);
      const less = outer.map(([y, q]): Corner => {
        const r = Math.hypot(y, q);
        return [(y / r) * (DISC.r - 2.4), (q / r) * (DISC.r - 2.4)];
      });
      wheel([...outer, ...less.reverse()], 2.36, tone, disc);
    }
    for (let i = 0; i < 3; i++) kit.bar('x', 1.5, 2.4, steelDark, disc, [0, 6 * Math.cos(i * 2.094), 6 * Math.sin(i * 2.094)], 18);
    return disc;
  });
  const homeDisc = piece('scheibe', far);
  wheel(cam(HOME, 0), 1.8, steelDark, homeDisc);
  kit.bar('x', 3, 4, brass, homeDisc, [0, 0, 0], 28);
  const big = piece('zahnrad', far);
  wheel(toothed(TEETH.drum, WHEEL.r, 0.36), 2, brass, big);
  kit.bar('x', 3, 4, brass, big, [0, 0, 0], 28);
  for (let i = 0; i < 5; i++) kit.bar('x', 2, 2.1, steelDark, big, [0, 7 * Math.cos(i * 1.2566), 7 * Math.sin(i * 1.2566)], 20);
  const small = piece('zahnrad', far);
  wheel(toothed(TEETH.motor, PINION.r, 0.36), 3, steel, small);
  kit.bar('x', 0.7, 11, steel, small, [0.5, 0, 0], 14);
  // Star that makes the yellow light flash.
  const star: Corner[] = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI;
    const r = 2 + 0.7 * (smooth(0.3, 0.7, 0.5 + 0.5 * Math.cos(STAR * a)));
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  wheel(star, 1.2, cream, small, 4.6);
  const engine = piece('motor', [-26, 0, -34]);
  kit.bar('x', 5.6, 9, steelDark, engine, [-76.5, 0, 0], 36);
  kit.bar('x', 5.9, 1, steel, engine, [-72.4, 0, 0], 36);
  for (let i = 0; i < 5; i++) kit.bar('x', 5.9, 0.4, steelDark, engine, [-74.6 - i * 1.5, 0, 0], 36);
  kit.box([10, 3, 7], steelDark, engine, [-76.5, -6, 0], 0.4);
  const stand = piece('kasten', back);
  for (const x of [-11, -72]) kit.box([2, SHAFT.y + 2.6 - 4, 5], steelDark, stand, [x, (SHAFT.y + 2.6 + 4) / 2, SHAFT.z], 0.3);
  kit.box([12, PINION.y - 7 - 4, 9], steelDark, stand, [-76.5, (PINION.y - 7 + 4) / 2, SHAFT.z], 0.3);

  // --- levers and contacts --------------------------------------------------------------------------------------------------------------------------------------------------------------
  const above: P3 = [0, 22, -30];
  const bank = piece('kontakte', above);
  kit.box([57, 3.4, 4], bakelite, bank, [-37.5, TOUCH.y + 4, TOUCH.z], 0.4);
  kit.box([57, 3, 3.4], bakelite, bank, [-37.5, PIVOT.y, PIVOT.z + 1.4], 0.4);
  kit.bar('x', 0.5, 58, steel, bank, [-37.5, PIVOT.y, PIVOT.z], 12);
  const holders = piece('kasten', back);
  for (const x of [-9.6, -66.4]) {
    kit.box([1.4, 3, 32], steelDark, holders, [x, TOUCH.y + 4, 5], 0.3);
  }
  const places = [...LAMPS.map((l) => PLACE[l]), HOME_X];
  for (const x of places) {
    kit.bar('y', 0.8, 1.8, brass, bank, [x, TOUCH.y + 1.4, TOUCH.z], 16);
    kit.bar('y', 1, 1.4, brass, bank, [x, TOUCH.y + 6.2, TOUCH.z], 6);
  }
  const reach = Math.hypot(SHAFT.z - PIVOT.z, 0);
  const levers = places.map((x) => {
    const lever = piece('hebel', above);
    kit.box([1.7, 0.7, PIVOT.z - TOUCH.z + 1], brass, lever, [0, 0.4, -(PIVOT.z - TOUCH.z) / 2], 0.2);
    kit.bar('x', ROLL, 1.6, steel, lever, [0, -1.4, -reach], 24);
    for (const s of [-1, 1]) kit.box([0.35, 2.6, 1.6], steelDark, lever, [s * 1, -0.6, -reach], 0.1);
    kit.bar('y', 0.8, 0.9, copper, lever, [0, 1, -(PIVOT.z - TOUCH.z)], 16);
    kit.bar('x', 0.9, 2.2, steelDark, lever, [0, 0, 0], 16);
    lever.userData.x = x;
    return lever;
  });
  /** Turn of a lever whose roller stands on a disc that is `h` high there. */
  const tilt = (h: number): number => {
    const roller = SHAFT.y + DISC.r + DISC.high * h + ROLL;
    return Math.asin(clamp((roller + 1.4 - PIVOT.y) / reach, -1, 1));
  };

  // --- guard: two magnets that only together pull the bar down -----------------------------------------------------------------------------------------------------------------
  const guardAt: P3 = [0, 34, -20];
  const guard = piece('aufpasser', guardAt);
  kit.box([30, 1.6, 12], bakelite, guard, [GUARD.x, GUARD.y - 0.8, GUARD.z], 0.4);
  for (const s of [-1, 1]) {
    kit.bar('y', 2.9, 6.4, copper, guard, [GUARD.x + s * 6.4, GUARD.y + 4, GUARD.z], 28);
    for (const y of [0.6, 7.4]) kit.bar('y', 3.5, 0.7, bakelite, guard, [GUARD.x + s * 6.4, GUARD.y + y, GUARD.z], 28);
    kit.bar('y', 1.3, 9, steel, guard, [GUARD.x + s * 6.4, GUARD.y + 4.5, GUARD.z], 20);
  }
  const post = 13.4;
  kit.box([1.4, 14, 3], steelDark, guard, [GUARD.x + post, GUARD.y + 7, GUARD.z], 0.2);
  kit.box([1.4, 16, 3], steelDark, guard, [GUARD.x - post, GUARD.y + 8, GUARD.z], 0.2);
  const bar = piece('aufpasser', guardAt);
  kit.box([27, 1.4, 3.6], steel, bar, [0, 0, 0], 0.3);
  for (const s of [-1, 1]) kit.box([0.6, 1.6, 6], copper, bar, [s * 11, 0.2, -3], 0.1);
  const spring = moving(kit.add(new TubeGeometry(curve(Array.from({ length: 49 }, (_, i): P3 => [0.95 * Math.cos(i * 0.785), i / 48, 0.95 * Math.sin(i * 0.785)])), 120, 0.2, 6), steel, guard, [GUARD.x, GUARD.y, GUARD.z]));

  // --- mast and lamps --------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [mast, mastNear] = [piece('mast', [0, 0, 22]), piece('mast', [0, 0, -22])];
  const tube: P2[] = [[0.6, MAST.r], [MAST.top, MAST.r], [MAST.top + 1.2, MAST.r - 1], [MAST.top + 1.2, 0.01], [MAST.top, 0.01], [MAST.top, MAST.r - 0.7], [0.6, MAST.r - 0.7]];
  kit.halves(tube, pole, mast, mastNear, cut, 28, 'y');
  kit.halves([[0.6, MAST.r], [1.6, 6.4], [0.8, 6.4], [0.6, MAST.r]], pole, mast, mastNear, null, 28, 'y');
  kit.lid(mastNear, [0, 0, -18]);

  /** Glass of the lamps: dark when off. Their own light is set in `shine`. */
  const lenses = Object.fromEntries(LAMPS.map((l) => [l, palette.solid(new Color(COLOUR[l]).multiplyScalar(0.36).getStyle(), 0.22, 0, { clearcoat: 1, side: DoubleSide, emissive: new Color(COLOUR[l]), emissiveIntensity: 0 })])) as Record<Lamp, MeshPhysicalMaterial>;
  const filaments = Object.fromEntries(LAMPS.map((l) => [l, palette.solid('#FFD9A0', 0.5, 0, { emissive: new Color('#FFC46B'), emissiveIntensity: 0 })])) as Record<Lamp, MeshPhysicalMaterial>;
  const bulbGlass = palette.solid('#EAF4F6', 0.05, 0, { transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1 });
  /** Bulb with its socket, the lamp shines towards -x. */
  const bulb = (group: Object3D, lamp: Lamp, y: number, x: number): void => {
    kit.bar('x', 1.6, 3.4, brass, group, [x + 3.6, y, 0], 20);
    kit.bar('x', 1.9, 1.4, black, group, [x + 5.4, y, 0], 20);
    moving(kit.ball(2.7, bulbGlass, group, [x, y, 0], [1.1, 1, 1]), 5);
    kit.add(new TorusGeometry(1, 0.22, 8, 20, Math.PI).rotateY(Math.PI / 2), filaments[lamp], group, [x, y - 0.3, 0]);
    for (const s of [-1, 1]) kit.rod([x + 2, y - 0.3, s * 0.6], [x, y - 0.3, s * 1], 0.1, steel, group, 6);
  };
  const headAt: P3 = [0, 14, -30];
  const [head, headNear, lamps] = [piece('autoampel', headAt), piece('autoampel', [30, 14, -30]), piece('birne', headAt)];
  const [h, d, w] = [31, 7, 11];
  for (const [g, s] of [[head, 1], [headNear, -1]] as const) {
    kit.box([2 * d, 2 * h, 1], housing, g, [0, 0, s * (w - 0.5)], 0.3);
    kit.box([1, 2 * h, w - 0.4], housing, g, [d - 0.5, 0, s * (w / 2)], 0.1);
    for (const y of [-h + 0.5, h - 0.5]) kit.box([2 * d, 1, w - 0.4], housing, g, [0, y, s * (w / 2)], 0.1);
    for (const y of [-10, 10]) kit.box([2 * d - 1.4, 0.8, w - 1], housing, g, [0.2, y, s * (w / 2)], 0.05);
    const front = shape([[0, -h], [w, -h], [w, h], [0, h]]);
    front.curves.length = 0;
    front.moveTo(0, -h);
    front.lineTo(w - 0.4, -h);
    front.lineTo(w - 0.4, h);
    front.lineTo(0, h);
    for (const y of [20, 0, -20]) {
      front.lineTo(0, y + LENS);
      front.absarc(0, y, LENS, Math.PI / 2, -Math.PI / 2, true);
    }
    front.lineTo(0, -h);
    const sheet = new ExtrudeGeometry(front, { depth: 1, bevelEnabled: false, curveSegments: 24 });
    // Outline x goes to the side `s`, y stays, thickness along the head's own axis.
    sheet.applyMatrix4(new Matrix4().set(0, 0, 1, -d, 0, 1, 0, 0, s, 0, 0, 0, 0, 0, 0, 1));
    kit.add(sheet, housing, g);
    for (const l of LAMPS.slice(0, 3)) {
      const y = ROOM[l];
      const start = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      const cap: P2[] = Array.from({ length: 8 }, (_, i): P2 => [-d - 1.6 + 1.9 * (i / 7) ** 2, (LENS - 0.1) * (i / 7)]);
      kit.turned('x', cap, lenses[l], g, [0, y, 0], 26, start, Math.PI);
      const dish: P2[] = Array.from({ length: 9 }, (_, i): P2 => [mix(3.6, -d + 1.4, (i / 8) ** 2), mix(1.7, LENS + 0.2, i / 8)]);
      kit.turned('x', dish, mirror, g, [0, y, 0], 26, start, Math.PI);
      // Visor over the glass, open below.
      const hood: P2[] = [[-d - 5.6, LENS + 0.5], [-d + 0.2, LENS + 0.5]];
      kit.turned('x', hood, housing, g, [0, y, 0], 18, s > 0 ? 1.45 * Math.PI : 0.92 * Math.PI, 0.63 * Math.PI);
    }
  }
  const redge = (x0: number, x1: number, y0: number, y1: number): void => void kit.face(shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), cut, head, -0.03);
  redge(d - 1, d, -h, h);
  for (const y of [-h, h - 1]) redge(-d, d - 1, y, y + 1);
  for (const y of [-10, 10]) redge(-d, d - 1, y - 0.4, y + 0.4);
  for (const y of [20, 0, -20]) {
    redge(-d, -d + 1, y + LENS, y + 10);
    redge(-d, -d + 1, y - 10, y - LENS);
    redge(-d - 5.6, -d, y + LENS + 0.2, y + LENS + 0.9);
  }
  for (const l of LAMPS.slice(0, 3)) bulb(lamps, l, ROOM[l], -0.6);
  kit.lid(headNear, [22, 0, 0]);
  // The lid has copied its materials: the near half of every glass has to light up as well.
  const nearLenses = LAMPS.map((l) => {
    const found = new Set<MeshPhysicalMaterial>();
    headNear.traverse((o) => {
      if (o instanceof Mesh && (o.material as MeshPhysicalMaterial).color.equals(lenses[l].color)) found.add(o.material as MeshPhysicalMaterial);
    });
    return [...found];
  });
  const arm = piece('mast', [0, 0, 22]);
  for (const y of [HEAD.y - 24, HEAD.y + 24]) kit.box([3, 2, 13], pole, arm, [MAST.x, y, -1], 0.3);
  kit.box([10, 2, 3], pole, arm, [MAST.x + 6, SMALL.y - 14, MAST.z], 0.3);
  kit.box([10, 2, 3], pole, arm, [MAST.x + 6, SMALL.y + 14, MAST.z], 0.3);

  // Small head for walkers, it looks to +x. Built like the big one, front to -x, then turned round.
  const little = piece('fussampel', [44, 0, 0]);
  const lampsSmall = piece('birne', [30, 0, 0]);
  const [sh, sd, sw] = [20, 5.4, 9.4];
  for (const s of [-1, 1]) kit.box([2 * sd, 2 * sh, 0.9], housing, little, [0, 0, s * (sw - 0.45)], 0.2);
  kit.box([0.9, 2 * sh, 2 * sw - 1], housing, little, [sd - 0.45, 0, 0], 0.1);
  for (const y of [-sh + 0.45, 0, sh - 0.45]) kit.box([2 * sd - 0.6, 0.9, 2 * sw - 1], housing, little, [0, y, 0], 0.1);
  const holes = new Shape();
  holes.moveTo(-sw + 0.3, -sh);
  holes.lineTo(sw - 0.3, -sh);
  holes.lineTo(sw - 0.3, sh);
  holes.lineTo(-sw + 0.3, sh);
  for (const l of LAMPS.slice(3)) holes.holes.push(new Path().absarc(0, ROOM[l], 7.6, 0, 2 * Math.PI, true) as Path);
  const mask = new ExtrudeGeometry(holes, { depth: 0.9, bevelEnabled: false, curveSegments: 26 });
  mask.rotateY(Math.PI / 2);
  kit.add(mask, housing, little, [-sd, 0, 0]);
  /** Little man of round and straight pieces, standing or walking. Seen from the front, x to the right of the person who looks. */
  const man = (walks: boolean): Shape[] => {
    const limb = (a: P2, b: P2, r: number): Shape => {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const at = Math.atan2(dy, dx);
      const s = new Shape();
      s.absarc(b[0], b[1], r, at - Math.PI / 2, at + Math.PI / 2, false);
      s.absarc(a[0], a[1], r, at + Math.PI / 2, at + 1.5 * Math.PI, false);
      return s;
    };
    const dot = new Shape();
    dot.absarc(0, 4.5, 1.25, 0, 2 * Math.PI, false);
    return walks
      ? [dot, limb([0, 2], [0, -0.6], 1.15), limb([0, -0.8], [2.2, -5], 0.7), limb([0, -0.8], [-1.9, -5], 0.7), limb([0.2, 2], [2.3, 0], 0.5), limb([-0.2, 2], [-2.2, 0.4], 0.5)]
      : [dot, limb([0, 1.8], [0, -0.6], 1.3), limb([0.65, -0.8], [0.8, -5], 0.72), limb([-0.65, -0.8], [-0.8, -5], 0.72), limb([1, 2.1], [3.6, 1.5], 0.5), limb([-1, 2.1], [-3.6, 1.5], 0.5)];
  };
  const disk = palette.solid('#171C1E', 0.4, 0, { clearcoat: 1 });
  for (const l of LAMPS.slice(3)) {
    kit.add(new CylinderGeometry(7.6, 7.6, 0.4, 36).rotateZ(Math.PI / 2), disk, little, [-sd + 0.3, ROOM[l], 0]);
    for (const part of man(l === 'fussGruen')) kit.add(new ShapeGeometry(part, 14).rotateY(-Math.PI / 2), lenses[l], little, [-sd + 0.04, ROOM[l], 0]);
    const dish: P2[] = Array.from({ length: 9 }, (_, i): P2 => [mix(3.4, -sd + 1.6, (i / 8) ** 2), mix(1.7, 7.4, i / 8)]);
    kit.turned('x', dish, mirror, lampsSmall, [0, ROOM[l], 0], 30);
    bulb(lampsSmall, l, ROOM[l], -0.4);
    kit.turned('x', [[-sd - 2.6, 8], [-sd + 0.2, 8]], housing, little, [0, ROOM[l], 0], 22, 1.02 * Math.PI, 0.96 * Math.PI);
  }

  // --- button -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const knob = piece('taster', [44, 0, 0]);
  kit.box([5, 15, 9], yellow, knob, [0, 0, 0], 1.2);
  kit.box([0.5, 4, 6], black, knob, [2.6, 4.4, 0], 0.3);
  const ready = palette.solid('#5A4A20', 0.4, 0, { emissive: new Color('#FFC02E'), emissiveIntensity: 0 });
  kit.box([0.3, 1.4, 4.6], ready, knob, [2.9, 4.4, 0], 0.2);
  const cap = moving(kit.add(new CylinderGeometry(2.6, 2.6, 2, 30).rotateZ(Math.PI / 2), chrome, knob, [2.8, -2.6, 0]));

  // --- wires -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const cables = piece('kabel', [0, 0, 0]);
  const ways = Object.fromEntries(LAMPS.map((l, i): [Lamp, CatmullRomCurve3] => {
    const x = PLACE[l];
    const lane2 = 2.4 + i * 1.7;
    const [mx, mz] = [MAST.x + (i - 2) * 0.95, MAST.z + 0.9];
    const start: P3[] = [[x, TOUCH.y + 6.8, TOUCH.z], [x, TOUCH.y + 9.6, TOUCH.z + 3], [x, TOUCH.y + 9.4, 12], [x + 1, TOUCH.y + 4, 20.2], [x + 2, 30, 20.6], [x + 5, 8.5 + i * 0.5, 19.6], [BOX.x1 - 7, 5.8, 12 + i * 0.7], [BOX.x1 - 5, 3, lane2 + 1.4], [BOX.x1 - 2.4, -0.8, lane2], [trench.x0 + 14, -0.9, lane2], [mx - 3, -0.7, mix(lane2, mz, 0.7)], [mx, 3, mz], [mx, 20, mz]];
    const end: P3[] = i < 3
      ? [[mx, HEAD.y + ROOM[l] - 12, mz], [mx, HEAD.y + ROOM[l] - 3, mz - 1], [MAST.x, HEAD.y + ROOM[l], 0], [MAST.x, HEAD.y + ROOM[l], HEAD.z + 5]]
      : [[mx, SMALL.y + ROOM[l] - 12, mz], [mx + 1, SMALL.y + ROOM[l] - 3, mz], [MAST.x + 5, SMALL.y + ROOM[l], MAST.z], [SMALL.x - 4.6, SMALL.y + ROOM[l], MAST.z]];
    return [l, curve([...start, ...end])];
  })) as Record<Lamp, CatmullRomCurve3>;
  for (const l of LAMPS) kit.add(new TubeGeometry(ways[l], 110, 0.42, 7), sheath, cables);
  const bell = curve([[BUTTON.x - 2, BUTTON.y, MAST.z], [MAST.x + 1, BUTTON.y - 1, MAST.z + 0.4], [MAST.x + 0.6, BUTTON.y - 8, MAST.z - 0.6], [MAST.x, 4, MAST.z - 0.6], [MAST.x - 4, -0.8, 3], [-4, -0.8, 2], [BOX.x1 - 2.4, -0.6, 2.4], [BOX.x1 - 5, 3.4, 6], [BOX.x1 - 10, 6.6, 14], [-44, 7, 18], [-74, 7, 14], [-77, 12, 6], [-76.5, PINION.y - 5, SHAFT.z]]);
  kit.add(new TubeGeometry(bell, 120, 0.42, 8), sheath, cables);

  // --- cars and figure -------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const cars = ['#2F8F8B', '#E0A53A', '#ECE7DA'].map((color) => {
    const car = piece('auto', [0, 0, 0]);
    const body = palette.solid(color, 0.35, 0, { clearcoat: 0.8 });
    const flank: Corner[] = [[0, 1.8, 0.8], [0, 5.4, 1], [-6.4, 6.4, 1], [-9.4, 9.8, 1.4], [-17, 9.8, 1.4], [-20.4, 6.2, 1], [-CAR.long, 5.8, 1], [-CAR.long, 1.8, 0.8]];
    kit.plate(shape(flank), 10.4, body, car, 0, 0.6);
    for (const s of [-1, 1]) {
      kit.plate(shape([[-7.4, 6.4, 0.3], [-9.8, 9, 0.4], [-12.8, 9, 0.2], [-12.8, 6.4, 0.2]]), 0.3, pane, car, s * 5.2, 0.04);
      kit.plate(shape([[-13.4, 6.4, 0.2], [-13.4, 9, 0.2], [-16.8, 9, 0.4], [-19.4, 6.4, 0.3]]), 0.3, pane, car, s * 5.2, 0.04);
      kit.ball(0.9, paint, car, [-0.2, 4.2, s * 3.4], [0.5, 1, 1.2]);
      for (const x of [-4.4, -17.6]) {
        kit.bar('z', 2.3, 1.8, rubber, car, [x, 2.4, s * 4.8], 24);
        kit.bar('z', 1.2, 1.9, steel, car, [x, 2.4, s * 4.85], 18);
      }
    }
    kit.box([0.4, 2.8, 8.4], pane, car, [-7.9, 8.1, 0], 0.1, [0, 0, 0.72]);
    kit.box([0.4, 3, 8.4], pane, car, [-18.8, 8, 0], 0.1, [0, 0, -0.75]);
    return car;
  });
  const figure = piece('figur', [0, 0, 0]);
  const coat = palette.solid('#C8622E', 0.5);
  kit.turned('y', [[0, 0.01], [0, 4], [1, 4.3], [9, 2.9], [11.6, 1.6], [12, 0.01]], coat, figure, [0, 0, 0], 30);
  kit.ball(3.1, wood, figure, [0, 14, 0]);
  kit.turned('y', [[15, 3.35], [16.2, 3.2], [17.6, 1.9], [18.2, 0.01]], coat, figure, [0, 0, 0], 26);
  for (const s of [-1, 1]) kit.ball(0.34, black, figure, [-2.9, 14.4, s * 1.1]);
  const legs = [-1, 1].map((s) => {
    const leg = piece('figur', [0, 0, 0]);
    kit.box([3.4, 1.8, 2.4], rubber, leg, [-0.5, 0.9, s * 1.7], 0.6);
    return leg;
  });

  kit.bake();

  // --- what shines --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const halos = Object.fromEntries(LAMPS.map((l, i) => {
    const g = glow(i < 3 ? 40 : 30, COLOUR[l]);
    (i < 3 ? head : little).add(g.mesh);
    g.mesh.position.set(i < 3 ? -d - 2.5 : -sd - 1.6, ROOM[l], 0);
    return [l, g];
  })) as Record<Lamp, ReturnType<typeof glow>>;
  const live = [...LAMPS.map((l) => ways[l]), bell].map((way, i) => {
    const color = i < 5 ? COLOUR[LAMPS[i]] : '#FFC02E';
    const m = moving(new InstancedMesh(new SphereGeometry(0.74, 8, 6), palette.solid('#FFFFFF', 0.4, 0, { emissive: new Color(color), emissiveIntensity: 1.1, color }), PEARLS), 5);
    m.frustumCulled = m.castShadow = m.receiveShadow = false;
    cables.add(m);
    return { m, way };
  });

  let state = new Crossing();
  let mine = state;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let clock = 0;
  let pushed = 0;
  let rested = false;
  const matrix = new Matrix4();
  const at = new Vector3();
  const none = new Quaternion();
  const one = new Vector3(1, 1, 1);

  function shine(): void {
    const dim = phases.apart > 0.5 ? 0.6 : 1;
    // The copies in the lid know only the lamps for cars.
    LAMPS.slice(0, 3).forEach((l, i) => nearLenses[i].forEach((m) => void (m.emissiveIntensity = 0.95 * state.light[l])));
    for (const l of LAMPS) {
      const p = state.light[l];
      lenses[l].emissiveIntensity = 0.95 * p;
      filaments[l].emissiveIntensity = 2.2 * p;
      halos[l].set(0.55 * p * dim);
    }
    ready.emissiveIntensity = state.asked ? 1.6 : 0;
    const open = phases.cut > 0.2 && phases.apart < 0.02;
    live.forEach(({ m, way }, i) => {
      const flows = i < 5 ? state.burns(LAMPS[i]) : state.running;
      m.visible = open && flows;
      if (!m.visible) return;
      for (let k = 0; k < PEARLS; k++) {
        way.getPointAt((k / PEARLS + clock * 0.16) % 1, at);
        m.setMatrixAt(k, matrix.compose(at, none, one));
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }

  function arrange(): void {
    for (const g of [road, lidOfTrench, ditch, box, wallLeft, doors, stand, holders, bank, guard, cables, arm]) kit.put(g, 0, 0);
    const spin = state.turns * 2 * Math.PI;
    kit.put(shaft, 0, SHAFT.y, SHAFT.z);
    shaft.rotation.x = spin;
    LAMPS.forEach((l, i) => {
      kit.put(discs[i], PLACE[l], SHAFT.y, SHAFT.z);
      discs[i].rotation.x = spin + (l === 'fussGruen' ? (state.slip / ROUND) * 2 * Math.PI : 0);
    });
    kit.put(homeDisc, HOME_X, SHAFT.y, SHAFT.z);
    homeDisc.rotation.x = spin;
    kit.put(big, WHEEL.x, SHAFT.y, SHAFT.z);
    big.rotation.x = spin;
    kit.put(small, WHEEL.x, PINION.y, SHAFT.z);
    small.rotation.x = meshed(Math.PI, TEETH.drum, spin, TEETH.motor);
    kit.put(engine, 0, PINION.y, SHAFT.z);
    levers.forEach((lever, i) => {
      const lamp = LAMPS[i];
      const high = lamp ? height(CAMS[lamp], state.round + (lamp === 'fussGruen' ? state.slip : 0)) : height(HOME, state.round);
      kit.put(lever, lever.userData.x as number, PIVOT.y, PIVOT.z);
      lever.rotation.x = tilt(high);
    });
    const low = mix(13.6, 10, state.bar);
    kit.put(bar, GUARD.x, GUARD.y + low, GUARD.z);
    spring.scale.y = low - 0.6;
    for (const g of [mast, mastNear]) kit.put(g, MAST.x, 0, MAST.z);
    for (const g of [head, headNear, lamps]) {
      kit.put(g, MAST.x, HEAD.y, HEAD.z);
      g.rotation.y = -Math.PI / 2;
    }
    for (const g of [little, lampsSmall]) {
      kit.put(g, SMALL.x, SMALL.y, MAST.z);
      g.rotation.y = Math.PI;
    }
    kit.put(knob, BUTTON.x, BUTTON.y, MAST.z);
    cap.position.x = 2.8 - 0.9 * smooth(0, 0.3, pushed);
    state.cars.forEach((c, i) => {
      // Turned the way from the back wheels to the front.
      const [front, rear] = [lane(c.s - 4.4), lane(c.s - 17.6)];
      const way = Math.atan2(front.z - rear.z, front.x - rear.x);
      kit.put(cars[i], front.x + 4.4 * Math.cos(way), 0.1, front.z + 4.4 * Math.sin(way));
      cars[i].rotation.y = -way;
    });
    const { walker } = state;
    const stride = state.crossing ? Math.sin(walker.steps * 9) : 0;
    const facing = (walker.to === walker.at ? walker.at === 0 : walker.to === 1) ? 0 : Math.PI;
    const ground = Math.abs(state.place - RING.x1) < 16.5 ? 0.2 : 1.1;
    const walkZ = (z(CROSSING.from) + z(CROSSING.to)) / 2;
    kit.put(figure, state.place, ground + 1 + 0.5 * Math.abs(stride), walkZ);
    figure.rotation.y = facing;
    legs.forEach((leg, i) => {
      const go = (i ? 1 : -1) * stride;
      kit.put(leg, state.place - Math.cos(facing) * go * 2, ground + Math.max(0, go) * 0.8, walkZ);
      leg.rotation.y = facing;
    });
    kit.setPhases(phases);
    shine();
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    state.step(dt);
    if (state.on) clock += dt;
    pushed = Math.max(0, pushed - dt);
    if (state.calm && pushed === 0) {
      if (rested) return false;
      rested = true;
    } else rested = false;
    arrange();
    return !rested;
  }
  arrange();

  // --- the ride -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const green = ways.fussGruen;
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const part = (a: number, b: number): number => clamp((s - a) / (b - a));
    if (s < RIDE.motor) return bell.getPointAt(part(0, RIDE.motor), target);
    // Over the wheels to the disc: here the drop follows the movement.
    if (s < RIDE.disc) {
      const u = part(RIDE.motor, RIDE.disc);
      const path: P3[] = [[-76.5, PINION.y - 5, SHAFT.z], [WHEEL.x, PINION.y, SHAFT.z - 3], [WHEEL.x, SHAFT.y, SHAFT.z - 6], [PLACE.fussGruen, SHAFT.y, SHAFT.z - 6], [PLACE.fussGruen, SHAFT.y + DISC.r + 2, SHAFT.z - 4], [PLACE.fussGruen, TOUCH.y, TOUCH.z]];
      return curve(path).getPointAt(u, target);
    }
    if (s < RIDE.bulb) return green.getPointAt(part(RIDE.disc, RIDE.bulb), target);
    return green.getPointAt(1, target).lerp(at.set(SMALL.x + sd + 9, SMALL.y + ROOM.fussGruen, MAST.z), part(RIDE.bulb, 1));
  };

  return {
    root,
    home: { direction: [6, 3.6, -7.4], target: [-8 * SCALE, 66 * SCALE, 0], size: [190 * SCALE, 178 * SCALE], apartZoom: 0.35, apartShift: [0, 0.2, 0], cutZoom: -0.09, cutShift: [-0.05, 0.16, 0] },
    footprint: [122 * SCALE, 82 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      state.on = on;
      rested = false;
    },
    input(control, value) {
      if (control === 'druecken' && value) {
        state.press();
        pushed = 0.35;
      }
      if (control === 'walze') state.turn(value);
      rested = false;
    },
    value: (control) => (control === 'walze' ? state.turns : 0),
    step,
    setExperiment(on) {
      state.trouble(on);
      rested = false;
    },
    tap(part) {
      if (part !== 'taster') return;
      state.press();
      pushed = 0.35;
      rested = false;
    },
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) state = mine;
      } else {
        if (riding === null) mine = state;
        state = new Crossing();
        state.on = true;
        state.round = rideRound(s);
        state.turns = state.round / ROUND;
        state.asked = s < RIDE.disc;
        state.cars = mine.cars.map((_, i) => ({ s: LINE - 1 - i * (CAR.long + CAR.gap), v: 0 }));
        for (const l of LAMPS) state.light[l] = l === 'fussGruen' ? (s > RIDE.bulb - 0.03 ? 1 : 0) : state.burns(l) ? 1 : 0;
        if (s > RIDE.disc && s <= RIDE.bulb - 0.03) state.light.fussRot = 0.15;
        clock = s * 30;
        pushed = s < 0.04 ? 0.35 : 0;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
