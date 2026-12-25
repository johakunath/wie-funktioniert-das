import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, RingGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { ARMS, BOX, CUPS, GUIDE, PLATE, PLATES, PUMP, RIDE, SPOON, SPOTS, SUMP, TUB, WATER, Washer, jetAt, levelOf, rideAngle, rideFlow, rise } from './motion';

const SCALE = 0.042;
const UP = new Vector3(0, 1, 0);
/** Middle of the pump, its axis points to the pit. */
const PUMP_Y = 8.4;
const HEAD = { from: -9, to: -3, r: 4.6 };
/** Plane at which the box is cut open. */
const FRONT = TUB.front;
const SHELF = { low: 25.6, high: 57 };
/** Drawn pieces of water in one jet. */
const BITS = 9;
const RAIN = 130;
const CRUMBS = 26;
const BEADS = 46;
const noise = (i: number, k: number): number => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
const chance = (i: number, k: number): number => Math.abs(noise(i, k));

/** A dishwasher, seen from the front. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#EFF1EF', 0.36, 0, { clearcoat: 0.5 });
  const inside = palette.shell('#C9D0D2', 0.34, 0.55, { side: DoubleSide });
  const top = palette.shell('#B98A55', 0.6);
  const seal = palette.shell('#3A4447', 0.8);
  // Stays orange when everything else turns to glass, but lets the water show.
  const armSkin = palette.solid('#E3982C', 0.38, 0, { clearcoat: 0.4, transparent: true });
  const pipeSkin = palette.shell('#8E9BA0', 0.45, 0.1);
  const casing = palette.shell('#8E9BA0', 0.45, 0.1, { side: DoubleSide });
  const wire = palette.solid('#DCE2E3', 0.4, 0.1);
  const china = palette.solid('#F7F5EE', 0.24, 0, { side: DoubleSide });
  const band = palette.solid('#3E7C8C', 0.35);
  const mug = palette.solid('#3F8C8A', 0.35, 0, { side: DoubleSide });
  const grid = palette.solid('#6E828A', 0.5);
  const silver = palette.solid('#D3D8DA', 0.2, 0.9);
  const wheelWhite = palette.solid('#E9E4D6', 0.4);
  const coil = palette.solid('#7A5B45', 0.45, 0.2, { emissive: new Color('#FF6A00'), emissiveIntensity: 0 });
  const lamp = palette.solid('#49595E', 0.4, 0, { emissive: new Color('#8FE3C4'), emissiveIntensity: 0 });
  const food = palette.solid('#FFFFFF', 0.75);
  const clear = (color: string, opacity: number): MeshPhysicalMaterial => palette.solid(color, 0.08, 0, { transparent: true, opacity, depthWrite: false, clearcoat: 1, side: DoubleSide });
  const glass = clear('#CFE6EA', 0.34);
  const water = clear('#4FA3BE', 0.55);
  const surface = clear('#6DB7CC', 0.6);
  const film = clear('#7FC0D2', 0.3);
  const spray = palette.solid('#A9DBEA', 0.1, 0, { transparent: true, opacity: 0.85, depthWrite: false, clearcoat: 1, emissive: new Color('#7FC6DC'), emissiveIntensity: 0.28 });
  const pearl = palette.solid('#F4FBFC', 0.3, 0, { emissive: new Color('#F4FBFC'), emissiveIntensity: 0.3 });
  const piece = kit.piece.bind(kit);
  const moving = <T extends Mesh>(mesh: T, order = 0): T => {
    mesh.userData.moves = true;
    mesh.renderOrder = order;
    return mesh;
  };
  const wet = <T extends Mesh>(mesh: T, order: number): T => {
    mesh.castShadow = mesh.receiveShadow = false;
    return moving(mesh, order);
  };
  /** Flat part with an outline seen from above, x and z, from height `y` upwards. */
  const slab = (outline: Shape, y: number, high: number, material: MeshPhysicalMaterial, parent: Object3D, bevel = 0.3): Mesh => {
    const g = new ExtrudeGeometry(outline, { depth: high - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 });
    g.rotateX(Math.PI / 2);
    g.translate(0, y + high - bevel, 0);
    return kit.add(g, material, parent);
  };
  const skin = (rows: P3[][], material: MeshPhysicalMaterial, parent: Object3D): Mesh => kit.loft(rows, material, parent);

  // --- box and door --------------------------------------------------------------------------------------------------------------------------------------------------
  const far: P3 = [-70, 0, 12];
  const box = piece('gehaeuse', far);
  for (const side of [-1, 1]) kit.box([2.4, BOX.high, 56], paint, box, [side * 28.8, BOX.high / 2, 2], 0.3);
  kit.box([55.2, 3.6, 56], paint, box, [0, BOX.high - 1.8, 2], 0.2);
  kit.box([55.2, BOX.high - 6, 2.4], paint, box, [0, BOX.high / 2 + 1, 28.8], 0.2);
  kit.box([62, 3, 62], top, box, [0, BOX.high + 1.6, 0], 0.5);
  kit.face(shape([[-30, 0], [-30, 82], [30, 82], [30, 0], [27.6, 0], [27.2, TUB.floor], [27.2, TUB.top], [-27.2, TUB.top], [-27.2, TUB.floor], [-27.6, 0]]), cut, box, FRONT - 0.02);
  const room = piece('kammer', far);
  for (const side of [-1, 1]) kit.box([0.5, TUB.top - TUB.floor, 53], inside, room, [side * 27.3, (TUB.top + TUB.floor) / 2, 0.5], 0.1);
  kit.box([54, 0.5, 53], inside, room, [0, TUB.top + 0.2, 0.5], 0.1);
  kit.box([54.4, TUB.top - TUB.floor, 0.5], inside, room, [0, (TUB.top + TUB.floor) / 2, 27.2], 0.1);
  for (const side of [-1, 1]) for (const y of [59, 66]) kit.box([1.1, 1.1, 48], steel, room, [side * 26.4, y, 0], 0.2);
  const frame = piece('gehaeuse', [-70, 0, -6]);
  kit.plate(shape([[-29.8, 10], [-29.8, 81.8], [29.8, 81.8], [29.8, 10], [26.4, 10], [26.4, 77.4], [-26.4, 77.4], [-26.4, 10]]), 0.5, seal, frame, FRONT - 0.35, 0.1);
  kit.box([59, 9.4, 1.2], paint, frame, [0, 4.8, FRONT + 1.4], 0.2);
  kit.box([54, 7.6, 0.8], inside, frame, [0, 13.6, FRONT + 0.6], 0.2);
  kit.lid(frame, [0, 0, -20]);

  const door = piece('tuer', [70, 0, 0]);
  kit.box([59.6, 71.4, 3], paint, door, [0, 35.9, -1.6], 0.6);
  kit.box([52, 62, 0.8], inside, door, [0, 34, 0.2], 0.3);
  kit.bar('x', 0.9, 36, steel, door, [0, 61, -5.6], 24);
  for (const side of [-1, 1]) kit.bar('z', 0.7, 2.6, steel, door, [side * 16, 61, -4.2], 16);
  kit.box([22, 3.2, 0.4], black, door, [0, 67.6, -3.2], 0.15);
  const lamps = kit.add(new CylinderGeometry(0.55, 0.55, 0.3, 16).rotateX(Math.PI / 2), lamp, door, [7, 67.6, -3.5]);
  moving(lamps);
  kit.lid(door, [0, 0, -26]);
  const powder = piece('spuelmittel', [70, 0, 12]);
  kit.box([15, 9.5, 1.6], grid, powder, [-7, 41, 1], 0.4);
  kit.box([9, 7.6, 0.8], wire, powder, [-9.4, 41, 2], 0.3);
  kit.bar('z', 1.7, 0.8, wire, powder, [-2, 41, 2], 24);
  kit.lid(powder, [0, 0, -26]);

  // --- floor that slopes to the pit, pit, sieve ---------------------------------------------------------------------------------------------------------------------------------------------
  /** Edge of the pit (0) to the walls (1), at an angle seen from the middle of the pit. */
  const slope = (angle: number, f: number): [number, number] => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const wall = Math.min(c > 0 ? (TUB.x - SUMP.x) / c : Infinity, c < 0 ? (-TUB.x - SUMP.x) / c : Infinity, s > 0 ? TUB.back / s : Infinity, s < 0 ? TUB.front / s : Infinity);
    const r = mix(SUMP.r, wall, f);
    return [SUMP.x + c * r, s * r];
  };
  const corners = [Math.atan2(TUB.back, TUB.x - SUMP.x), Math.atan2(TUB.back, -TUB.x - SUMP.x), 2 * Math.PI + Math.atan2(TUB.front, -TUB.x - SUMP.x), 2 * Math.PI + Math.atan2(TUB.front, TUB.x - SUMP.x)];
  const fan = (half: number): number[] => [...Array.from({ length: 25 }, (_, i) => half * Math.PI + (i * Math.PI) / 24), ...corners.filter((a) => a > half * Math.PI && a < (half + 1) * Math.PI)].sort((a, b) => a - b);
  const ground = (half: number, lift: number): P3[][] => [0, 1].map((f) => fan(half).map((a): P3 => {
    const [x, z] = slope(a, f);
    return [x, mix(SUMP.rim, TUB.floor, f) + lift, z];
  }));
  const [floor, floorNear] = [piece('boden', [0, 6, 0]), piece('boden', [0, 6, -10])];
  [floor, floorNear].forEach((g, half) => {
    skin(ground(half, 0), inside, g);
    skin(ground(half, -1), inside, g);
  });
  for (const [a, b] of [[SUMP.x + SUMP.r, TUB.x], [SUMP.x - SUMP.r, -TUB.x]]) kit.face(shape([[a, SUMP.rim], [b, TUB.floor], [b, TUB.floor - 1], [a, SUMP.rim - 1]]), cut, floor, -0.01);
  const wash = [floor, floorNear].map((g, half) => wet(skin(ground(half, 0.2), film, g), 3));
  kit.lid(floorNear, [0, 0, -16]);

  const [pit, pitNear] = [piece('sumpf', [0, 0, 0]), piece('sumpf', [0, 0, -16])];
  const [low, wall] = [SUMP.floor, 0.8];
  const bowl: P2[] = [[SUMP.rim, SUMP.r], [low, SUMP.r], [low, 0.01], [low - wall, 0.01], [low - wall, SUMP.r + wall], [SUMP.rim, SUMP.r + wall]];
  kit.halves(bowl, casing, pit, pitNear, cut, 36, 'y');
  kit.lid(pitNear, [0, 0, -14]);
  const sieve = piece('sieb', [0, 15, 0]);
  for (let i = 0; i < 26; i++) {
    const a = (i * 2 * Math.PI) / 26;
    kit.rod([4.1 * Math.cos(a), 8.2, 4.1 * Math.sin(a)], [4.1 * Math.cos(a), 16, 4.1 * Math.sin(a)], 0.13, silver, sieve, 6);
  }
  for (const y of [8.2, 10.2, 12.2, 14.2, 16]) kit.add(new TorusGeometry(4.1, y > 15 ? 0.35 : 0.16, 8, 32).rotateX(Math.PI / 2), silver, sieve, [0, y, 0]);
  const sheet = palette.solid('#D3D8DA', 0.25, 0.8, { side: DoubleSide });
  kit.add(new RingGeometry(4.2, 7.9, 30, 1, 0, Math.PI).rotateX(Math.PI / 2), sheet, sieve, [0, SUMP.rim + 0.05, 0]);

  // --- pump: suction pipe, wheel, heater, motor ---------------------------------------------------------------------------------------------------------------------------------
  const down: P3 = [0, 0, 0];
  const [pump, pumpNear] = [piece('pumpe', down), piece('pumpe', [0, 0, -14])];
  const { from, to, r } = HEAD;
  const w = 0.6;
  const mouth = SUMP.x - SUMP.r - 0.4;
  const volute: P2[] = [[mouth, 2], [to + w, 2], [to, r - w], [from + w, r - w], [from + w, 0.7], [from, 0.7], [from, r - 0.3], [from + 0.3, r], [to, r], [to + w, r - 0.4], [to + w + 0.5, 2.6], [mouth, 2.6]];
  kit.halves(volute, casing, pump, pumpNear, cut, 32);
  const filled = wet(kit.turned('x', [[from + w + 0.1, 0.1], [from + w + 0.1, r - w - 0.15], [to - 0.1, r - w - 0.15], [to + w, 1.85], [mouth - 0.1, 1.85]], water, pump, [0, 0, 0], 28, -Math.PI / 2, Math.PI), 4);
  kit.lid(pumpNear, [0, 0, -14]);
  const motor = piece('motor', [-14, 0, 0]);
  kit.bar('x', 3.9, 12, steelDark, motor, [-15.6, 0, 0], 36);
  for (let i = 0; i < 7; i++) kit.bar('x', 4.3, 0.5, steelDark, motor, [-20.4 + i * 1.6, 0, 0], 36);
  kit.bar('x', 2.6, 1.6, black, motor, [-22.2, 0, 0], 30);
  kit.bar('x', 0.6, 3, steel, motor, [-9.2, 0, 0], 16);
  kit.box([8, 2.6, 5], steelDark, motor, [-15.6, -5.2, 0], 0.4);
  const turning = kit.piece('laufrad', [0, 0, 0]);
  kit.bar('x', 3.3, 0.5, wheelWhite, turning, [-1.8, 0, 0], 32);
  kit.bar('x', 1, 2.6, wheelWhite, turning, [-0.6, 0, 0], 20, 0.6);
  for (let i = 0; i < 6; i++) {
    const blade = Array.from({ length: 5 }, (_, k): P2 => {
      const [rr, a] = [mix(0.9, 3.3, k / 4), (i * Math.PI) / 3 - 0.9 * (k / 4)];
      return [rr * Math.cos(a), rr * Math.sin(a)];
    });
    skin([0, 1].map((e) => blade.map(([y, z], k): P3 => [e ? mix(1.4, 0.4, k / 4) : -1.6, y, z])), palette.solid('#E9E4D6', 0.4, 0, { side: DoubleSide }), turning);
  }
  const heat = piece('heizung', [0, 0, 12]);
  for (const x of [-8, -7.1]) kit.add(new TorusGeometry(3.6, 0.32, 10, 40).rotateY(Math.PI / 2), coil, heat, [x, 0, 0]);

  // --- pipes to both arms -----------------------------------------------------------------------------------------------------------------------------------------------------
  const curve = (points: P3[]): CatmullRomCurve3 => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const shortWay = curve([[-6, 12, 0], [-6, 13.4, 0.6], [-4.4, 14, 2.4], [-1.6, 14.1, 1.4], [0, 14.8, 0], [0, 17, 0], [0, 20, 0]]);
  const longWay = curve([[-4.4, 14, 2.4], [-4, 14.1, 6], [-2, 14.1, 18], [0, 14.6, 24], [0, 17, 25.4], [0, 24, 25.6], [0, 48, 25.6], [0, 53, 25], [0, 54.8, 22], [0, 54.9, 16], [0, 54.9, 3], [0, 54.6, 0.6], [0, 53, 0]]);
  const pipes = piece('rohr', [-24, 0, 14]);
  const cores = [shortWay, longWay].map((c, i) => {
    kit.add(new TubeGeometry(c, i ? 90 : 30, 1.15, 14), pipeSkin, pipes);
    return wet(kit.add(new TubeGeometry(c, i ? 90 : 30, 0.9, 12), water, pipes), 4);
  });
  const suction = curve([[SUMP.x - 2, 9.5, -0.6], [mouth, PUMP_Y, -0.4], [to, PUMP_Y, -0.3], [-5.4, PUMP_Y, -0.3]]);

  // --- arms -------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const blade = (long: number, wide: number, less: number): Shape => {
    const s = new Shape();
    const [root2, tip] = [wide - less, wide * 0.72 - less];
    s.moveTo(-long + tip, -tip);
    s.lineTo(-4, -root2);
    s.quadraticCurveTo(0, -root2 - 1.6, 4, -root2);
    s.lineTo(long - tip, -tip);
    s.absarc(long - tip, 0, tip, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(4, root2);
    s.quadraticCurveTo(0, root2 + 1.6, -4, root2);
    s.lineTo(-long + tip, tip);
    s.absarc(-long + tip, 0, tip, Math.PI / 2, (3 * Math.PI) / 2, false);
    return s;
  };
  const arms = ARMS.map((plan, i) => {
    const arm = piece(i ? 'arm_oben' : 'arm_unten', [0, i ? 46 : 17, 0]);
    slab(blade(plan.long + 1, 2.5, 0), -1.1, 2.2, armSkin, arm, 0.5);
    wet(slab(blade(plan.long + 1, 2.5, 0.6), -0.55, 1.1, water, arm, 0.2), 4);
    kit.bar('y', 1.9, 1.6, armSkin, arm, [0, i ? 1.4 : -1.7, 0], 28);
    for (const n of plan.nozzles) {
      const lean = -Math.sign(n.at) * n.lean;
      kit.bar('y', 0.95, 0.7, steel, arm, [n.at, 1.2, 0], 18, 0.8).rotation.x = lean;
      kit.box([0.5, 0.3, 1.1], black, arm, [n.at, 1.2 + 0.42 * Math.cos(lean), 0.42 * Math.sin(lean)], 0.05, [lean, 0, 0]);
    }
    return arm;
  });

  // --- baskets and dishes ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const basket = (group: Group, y0: number, y1: number, x: number, z: number, nx: number, nz: number): void => {
    const rr = 0.24;
    for (let i = 0; i <= nx; i++) {
      const u = mix(-x, x, i / nx);
      kit.rod([u, y0, -z], [u, y0, z], rr, wire, group, 6);
      for (const side of [-1, 1]) kit.rod([u, y0, side * z], [u, y1, side * z], rr, wire, group, 6);
    }
    for (let i = 0; i <= nz; i++) {
      const v = mix(-z, z, i / nz);
      kit.rod([-x, y0 - 0.4, v], [x, y0 - 0.4, v], rr, wire, group, 6);
      for (const side of [-1, 1]) kit.rod([side * x, y0, v], [side * x, y1, v], rr, wire, group, 6);
    }
    for (const y of [mix(y0, y1, 0.5), y1]) {
      const thick = y === y1 ? 0.42 : rr;
      for (const side of [-1, 1]) {
        kit.rod([-x, y, side * z], [x, y, side * z], thick, wire, group, 8);
        kit.rod([side * x, y, -z], [side * x, y, z], thick, wire, group, 8);
      }
    }
  };
  const lower = piece('korb_unten', [0, 24, 0]);
  basket(lower, SHELF.low, 35, 25.4, 22.6, 10, 9);
  for (const [x, z] of PLATES) for (const u of [-5.4, 5.4]) kit.rod([x + u, SHELF.low, z + 1.6], [x + u, SHELF.low + 9, z + 2.4], 0.24, wire, lower, 6);
  const higher = piece('korb_oben', [0, 56, 0]);
  basket(higher, SHELF.high, 66, 25, 22, 12, 9);

  const lean = PLATE.lean;
  const plates = piece('teller', [0, 36, 0]);
  for (const [x, z] of PLATES) {
    const plate = piece(null, [0, 0, 0], plates);
    kit.put(plate, x, PLATE.y, z);
    plate.rotation.x = lean;
    kit.turned('z', [[0.1, 0.01], [0.1, 7.2], [-1.25, 11.9], [-1.1, 12.05], [-0.8, 12], [0.75, 7.4], [0.75, 0.01]], china, plate, [0, 0, 0], 44);
    kit.add(new TorusGeometry(11, 0.16, 6, 48), band, plate, [0, 0, -1.05]);
  }
  const cups = piece('glaeser', [0, 66, 0]);
  const cocoa = CUPS.map(([x, z], i) => {
    const y = SHELF.high + 0.3;
    if (i % 3 === 2) {
      kit.turned('y', [[0, 3.9], [8.4, 3.7], [8.8, 3.2], [8.8, 0.01]], mug, cups, [x, y, z], 28);
      kit.add(new TorusGeometry(2.1, 0.45, 10, 24, Math.PI).rotateZ(-Math.PI / 2), mug, cups, [x + 3.7, y + 4.4, z]);
      return null;
    }
    moving(kit.turned('y', [[0, 3.8], [10.6, 3.1], [11, 2.7], [11, 0.01]], glass, cups, [x, y, z], 28), 5);
    const stain = palette.solid('#7A4A2A', 0.6, 0, { transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide });
    return wet(kit.turned('y', [[3.6, 3.36], [10.2, 2.95], [10.5, 2.6], [10.5, 0.01]], stain, cups, [x, y, z], 24), 4);
  });

  const cutlery = piece('besteck', [0, 24, -22]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) kit.box([0.5, 8, 0.3], grid, cutlery, [-4.6 + i * 1.84, 30, -19 + side * 2.7], 0.08);
    for (const y of [26.2, 30, 34]) kit.box([10, 0.7, 0.4], grid, cutlery, [0, y, -19 + side * 2.7], 0.1);
    for (const y of [26.2, 30, 34]) kit.box([0.4, 0.7, 5.4], grid, cutlery, [side * 4.9, y, -19], 0.1);
  }
  kit.box([10, 0.4, 5.4], grid, cutlery, [0, 26, -19], 0.1);
  const spoonAt = (group: Group, x: number, y: number, z: number, tilt: number): void => {
    const s = piece(null, [0, 0, 0], group);
    kit.put(s, x, y, z, tilt);
    kit.box([0.9, 12, 0.35], silver, s, [0, -2.6, 0], 0.15);
    kit.ball(1, silver, s, [0, 5.2, 0], [1.7, 2.5, 0.45]);
  };
  const forkAt = (group: Group, x: number, y: number, z: number, tilt: number): void => {
    const s = piece(null, [0, 0, 0], group);
    kit.put(s, x, y, z, tilt);
    kit.box([0.9, 12, 0.35], silver, s, [0, -2.6, 0], 0.15);
    kit.box([2.5, 1.4, 0.35], silver, s, [0, 3.8, 0], 0.15);
    for (let i = 0; i < 4; i++) kit.box([0.34, 3.4, 0.3], silver, s, [-1.06 + i * 0.71, 5.8, 0], 0.1);
  };
  forkAt(cutlery, -3.2, 35.4, -18.4, 0.08);
  spoonAt(cutlery, -1, 35.6, -19.6, -0.05);
  forkAt(cutlery, 1.1, 35.2, -18.2, -0.1);
  const spoon = piece('loeffel', [0, 38, -22]);
  kit.box([1, 14, 0.4], silver, spoon, [0, -3, 0], 0.15);
  kit.ball(1, silver, spoon, [0, 6, 0], [1.8, 2.6, 0.5]);

  kit.bake();

  // --- what moves -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const rows = (g: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Object3D, order: number): InstancedMesh => {
    const m = moving(new InstancedMesh(g, material, count), order);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = false;
    parent.add(m);
    return m;
  };
  const drops = piece('strahlen');
  const jets = ARMS.map((plan) => rows(new SphereGeometry(1, 8, 6), spray, plan.nozzles.length * BITS, drops, 6));
  const rain = rows(new SphereGeometry(1, 7, 5), spray, RAIN, drops, 6);
  const dirt = rows(new SphereGeometry(1, 10, 7), food, SPOTS.length, plates, 0);
  const colours = ['#8A4B1E', '#5E7A2E', '#E0A32E'].map((c) => new Color(c));
  SPOTS.forEach((s, i) => dirt.setColorAt(i, colours[s.kind]));
  const crumbs = rows(new SphereGeometry(1, 7, 5), food, CRUMBS, sieve, 0);
  for (let i = 0; i < CRUMBS; i++) crumbs.setColorAt(i, colours[i % 3]);
  const beads = rows(new SphereGeometry(0.34, 8, 6), pearl, BEADS, pipes, 5);

  /** Water that stands in the pit and on the floor: its top, and the face where it is cut. */
  const angles = [...fan(0), ...fan(1).slice(1)];
  const lake = new BufferGeometry();
  lake.setAttribute('position', new BufferAttribute(new Float32Array((angles.length + 1) * 3), 3));
  lake.setIndex(angles.slice(1).flatMap((_, i) => [0, i + 1, i + 2]));
  const pool = piece('wasser', [0, 0, 0]);
  const lakeMesh = wet(new Mesh(lake, surface), 2);
  const side = new BufferGeometry();
  side.setAttribute('position', new BufferAttribute(new Float32Array(18), 3));
  side.setIndex([1, 2, 3, 1, 3, 4, 0, 1, 4, 0, 4, 5]);
  const sideMesh = wet(new Mesh(side, water), 4);
  for (const m of [lakeMesh, sideMesh]) {
    m.frustumCulled = false;
    pool.add(m);
  }

  let washer = new Washer();
  let mine = washer;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let drawn = '';
  /** Runs while the pump runs: time for everything that falls. */
  let clock = 0;
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const [at, next, size] = [new Vector3(), new Vector3(), new Vector3()];
  const still = new Quaternion();

  /** A drawn out drop at `at`, along its way. */
  const streak = (mesh: InstancedMesh, i: number, thick: number, long: number, dir: Vector3): void => {
    turn.setFromUnitVectors(UP, dir.normalize());
    mesh.setMatrixAt(i, matrix.compose(at, turn, size.set(thick, long, thick)));
  };
  const nothing = (mesh: InstancedMesh, i: number): void => void mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
  const fract = (x: number): number => ((x % 1) + 1) % 1;

  function splash(): void {
    const together = phases.apart < 0.02;
    const strong = clamp(washer.flow / PUMP);
    const on = together && washer.flow > 25;
    drops.visible = on;
    if (on) {
      ARMS.forEach((plan, k) => {
        const { a, w: speed } = washer.arms[k];
        plan.nozzles.forEach((n, j) => {
          const whole = rise(plan, n, washer.flow);
          for (let b = 0; b < BITS; b++) {
            const u = fract(b / BITS + clock * 2.3 + j * 0.37);
            const t = whole * u;
            at.set(...jetAt(plan, n, washer.flow, a, speed, t));
            next.set(...jetAt(plan, n, washer.flow, a, speed, t + 0.002)).sub(at);
            if (Math.abs(at.x) > 26.4 || at.z > 26 || at.z < TUB.front + 0.6) nothing(jets[k], j * BITS + b);
            else streak(jets[k], j * BITS + b, mix(0.34, 0.5, u), mix(2, 1.4, u), next);
          }
        });
        jets[k].instanceMatrix.needsUpdate = true;
      });
      for (let i = 0; i < RAIN; i++) {
        const high = i % 2 ? mix(26, 48, chance(i, 1)) : mix(50, 76, chance(i, 1));
        const end = i % 2 ? 17 : 27;
        const [x, z] = [mix(-25, 25, chance(i, 2)), mix(-23, 25, chance(i, 3))];
        const t = fract(clock * 1.5 + chance(i, 4)) * 0.42;
        const y = high - 490 * t * t;
        if (y < end || chance(i, 5) > strong * 1.2) nothing(rain, i);
        else {
          at.set(x, y, z);
          streak(rain, i, 0.24, 0.4 + 1.6 * t, next.set(0, -1, 0));
        }
      }
      rain.instanceMatrix.needsUpdate = true;
    }
    wash.forEach((m, half) => (m.visible = on && (half === 0 || phases.cut < 0.2)));
    film.opacity = 0.34 * smooth(0, 0.5, strong);

    const { y, cover } = levelOf(washer.left);
    const spots = lake.getAttribute('position') as BufferAttribute;
    spots.setXYZ(0, SUMP.x, y, 0);
    angles.forEach((a, i) => {
      const [x, z] = slope(a, cover);
      const inner = cover > 0 ? 1 : 0.985;
      spots.setXYZ(i + 1, SUMP.x + (x - SUMP.x) * inner, y, phases.cut > 0.2 ? Math.max(0, z * inner) : z * inner);
    });
    spots.needsUpdate = true;
    lake.computeVertexNormals();
    const corner = side.getAttribute('position') as BufferAttribute;
    const [l, rr] = [SUMP.x + SUMP.r, SUMP.x - SUMP.r];
    const brim = Math.min(y, SUMP.rim);
    const line: P2[] = [[slope(Math.PI, cover)[0], y], [rr, brim], [rr, SUMP.floor], [l, SUMP.floor], [l, brim], [slope(0, cover)[0], y]];
    line.forEach(([x, h], i) => corner.setXYZ(i, x, h, -0.04));
    corner.needsUpdate = true;
    side.computeVertexNormals();
    pool.visible = together;
    sideMesh.visible = phases.cut > 0.2;

    washer.dirt.forEach((d, i) => {
      const s = SPOTS[i];
      const plate = PLATES[s.plate];
      const r0 = Math.hypot(s.u, s.v);
      const z = r0 < 7.2 ? 0.1 : mix(0.1, -1.25, (r0 - 7.2) / 4.7);
      const [c, q] = [Math.cos(lean), Math.sin(lean)];
      at.set(plate[0] + s.u, PLATE.y + s.v * c - z * q, plate[1] + s.v * q + z * c);
      const big = s.size * 1.25 * Math.sqrt(d);
      dirt.setMatrixAt(i, matrix.compose(at, still, size.set(big * 1.25, big, 0.3 + 0.25 * d)));
    });
    dirt.visible = true;
    dirt.instanceMatrix.needsUpdate = true;
    washer.milk.forEach((d, i) => {
      const stain = cocoa[i];
      if (!stain) return;
      (stain.material as MeshPhysicalMaterial).opacity = 0.8 * d;
      stain.visible = d > 0.01;
    });
    const caught = Math.round(washer.clean * CRUMBS);
    for (let i = 0; i < CRUMBS; i++) {
      if (i >= caught) nothing(crumbs, i);
      else {
        const a = chance(i, 7) * 2 * Math.PI;
        const inner = i % 3 !== 0;
        const d = inner ? 3.4 * Math.sqrt(chance(i, 8)) : mix(4.8, 7.3, chance(i, 8));
        const z = Math.sin(a) * d;
        at.set(Math.cos(a) * d, inner ? 8.5 + 2.2 * chance(i, 9) : 15.4, inner ? z : Math.abs(z));
        crumbs.setMatrixAt(i, matrix.compose(at, still, size.setScalar(0.4 + 0.25 * chance(i, 10))));
      }
    }
    crumbs.instanceMatrix.needsUpdate = true;

    beads.visible = together && phases.cut > 0.2 && washer.flow > 25;
    if (beads.visible) {
      const ways = [suction, shortWay, longWay];
      const count = [6, 8, BEADS - 14];
      let i = 0;
      ways.forEach((way, k) => {
        for (let b = 0; b < count[k]; b++) {
          way.getPointAt(fract(b / count[k] + (washer.gone * [0.0012, 0.001, 0.00022][k])), at);
          const a = b * 2.4;
          at.x += Math.cos(a) * 0.4;
          at.y += Math.sin(a) * 0.4;
          beads.setMatrixAt(i++, matrix.compose(at, still, size.setScalar(1)));
        }
      });
      beads.instanceMatrix.needsUpdate = true;
    }
    const wetPipes = washer.left < WATER - 60;
    for (const c of cores) c.visible = wetPipes;
    filled.visible = together;
    armSkin.opacity = 1 - 0.52 * phases.glass * (1 - phases.apart);
    coil.emissiveIntensity = 0.95 * smooth(0, 0.35, strong);
    (lamps.material as MeshPhysicalMaterial).emissiveIntensity = washer.on ? 1.2 : 0;
  }

  function arrange(): void {
    for (const g of [box, room, frame, floor, floorNear, pipes, lower, higher, plates, cups, cutlery, drops, pool]) kit.put(g, 0, 0);
    for (const g of [pit, pitNear, sieve]) kit.put(g, SUMP.x, 0);
    for (const g of [pump, pumpNear, motor, heat]) kit.put(g, 0, PUMP_Y);
    kit.put(turning, -5.6, PUMP_Y);
    turning.rotation.x = washer.wheel;
    for (const g of [door, powder]) {
      kit.put(g, 0, 10.2, -27);
      g.rotation.x = -1.5 * smooth(0, 1, washer.door);
    }
    arms.forEach((arm, i) => {
      kit.put(arm, 0, ARMS[i].y);
      arm.rotation.y = -washer.arms[i].a;
    });
    if (washer.spoon) kit.put(spoon, SPOON[0], 28.4, SPOON[1]);
    else kit.put(spoon, 3.2, 35.8, -19.4, 0.06);
    kit.setPhases(phases);
    splash();
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    washer.step(dt);
    if (washer.flow > 0) clock += dt;
    const now = washer.calm ? [washer.spoon, washer.open, washer.clean].join('|') : '';
    if (now && now === drawn) return false;
    drawn = now;
    arrange();
    return true;
  }
  arrange();

  // --- the ride -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const guide = ARMS[0].nozzles[GUIDE];
  const TURN = 2.45;
  const HIT = 35;
  const flight = rise(ARMS[0], guide, rideFlow, HIT);
  const hit = new Vector3(...jetAt(ARMS[0], guide, rideFlow, rideAngle(RIDE.nozzle), 0, flight));
  const homeWay = curve([[hit.x, 24, hit.z - 0.6], [hit.x + 0.2, 18, hit.z - 0.6], [hit.x + 0.6, 16.4, -9], [12, 15.6, -5.4], [13, 13, -1.5], [13, 10.6, -0.8]]);
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const part = (a: number, b: number): number => clamp((s - a) / (b - a));
    if (s < RIDE.pump) return target.lerpVectors(next.set(13, 10.6, -0.8), at.set(mouth, PUMP_Y, -0.5), clamp(part(0, RIDE.pump) * 2)).lerp(at.set(-4.4, PUMP_Y, -0.9), clamp(part(0, RIDE.pump) * 2 - 1));
    if (s < RIDE.hub) {
      const u = part(RIDE.pump, RIDE.hub);
      if (u < 0.25) return target.set(-4.4, PUMP_Y, -0.9).lerp(at.set(-6, 12, 0), u * 4);
      return shortWay.getPointAt((u - 0.25) / 0.75, target);
    }
    if (s < RIDE.nozzle) {
      const [far2, a] = [guide.at * part(RIDE.hub, RIDE.nozzle), rideAngle(s)];
      return target.set(Math.cos(a) * far2, mix(20, ARMS[0].y + 0.4, clamp(part(RIDE.hub, RIDE.nozzle) * 4)), Math.sin(a) * far2);
    }
    if (s < RIDE.plate) return target.set(...jetAt(ARMS[0], guide, rideFlow, rideAngle(RIDE.nozzle), 0, flight * part(RIDE.nozzle, RIDE.plate)));
    const u = part(RIDE.plate, 1);
    if (u < 0.3) return target.copy(hit).lerp(at.set(hit.x, 24, hit.z - 0.6), (u / 0.3) ** 2);
    return homeWay.getPointAt((u - 0.3) / 0.7, target);
  };

  return {
    root,
    home: { direction: [3.4, 1.9, -9], target: [0, 41 * SCALE, 0], size: [74 * SCALE, 92 * SCALE], apartZoom: 0.8, apartShift: [-0.1, 1.15, 0], cutZoom: -0.02, cutShift: [0, -0.1, 0] },
    footprint: [36 * SCALE, 36 * SCALE],
    setPhases(now: Phases) {
      phases = now;
      arrange();
    },
    setRunning(on) {
      washer.on = on;
      if (on) washer.open = false;
      drawn = '';
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'pumpe') washer.power = clamp(value);
      if (control === 'tuer' && value) washer.open = !washer.open;
      if (control === 'geschirr' && value) washer.dirty();
      drawn = '';
    },
    value: (control) => (control === 'pumpe' ? washer.power : 0),
    step,
    setExperiment(on) {
      washer.trouble(on);
      drawn = '';
    },
    tap(part) {
      if (part === 'tuer') {
        washer.open = !washer.open;
        drawn = '';
      }
    },
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) washer = mine;
      } else {
        if (riding === null) mine = washer;
        washer = new Washer();
        washer.on = true;
        washer.flow = rideFlow;
        washer.away = 1390;
        washer.gone = s * 9000;
        washer.wheel = s * 60;
        washer.arms = [{ a: rideAngle(s), w: TURN }, { a: rideAngle(s) + 0.8, w: TURN }];
        washer.dirt = SPOTS.map((_, i) => (chance(i, 3) < 0.35 ? 0 : 1));
        washer.milk = CUPS.map((_, i) => 0.4 + 0.2 * (i % 3));
        clock = s * 9;
      }
      riding = s;
      drawn = '';
      arrange();
    },
  };
}
