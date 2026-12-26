import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, SphereGeometry, type Mesh, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { Rods, bends, heatColour } from '../../engine/warmfloor';
import { Circulator, Dial, FloorLayers, RisingWarmth, SINK, Thermometer, arc, box, noise, pipe as tube, slab as plate, slippers } from '../../engine/warmroom';
import {
  AIR_LEFT, AIR_RIGHT, AIR_ROWS, AT, COIL_Z, COLD_IN, CONDENSE, EVAPORATE, HOT, LIQUID, PLACE, PLATE, PUMP, Pump, RETURN, SCROLL, SNAKE, SUCTION, SUPPLY, VALVE,
  course, inPocket, orbit, refrigerant, round, spiral, wishOf,
} from './motion';

const SCALE = 0.021; // one centimetre
const UNIT = { x0: -121, x1: -25, y0: 16, y1: 104, z0: 6, z1: 52, cut: 20 };
const INNER = { x0: 42, x1: 116, y0: 66, y1: 140, z0: 28, z1: 61, cut: 34 };
const WALL = { x1: 10, z0: 62, z1: 68, top: 178 };
const FAN: P3 = [-89, 60, 23];
const BLADE = 25.5;
const [CX, CY] = SCROLL.at;
const SHELL = { r: 14.2, z0: 13, cut: 22, z1: 36 };
/** One watt on the board that counts the warmth. */
const WATT = 0.108;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const plaster = palette.shell('#EDE8DD', 0.9);
  const paint = palette.shell('#F1F2EF', 0.35, 0, { clearcoat: 0.6 });
  const dark = palette.shell('#4A5357', 0.45, 0.3);
  const copper = palette.early(palette.shell('#C98353', 0.32, 0.8));
  const wrap = palette.early(palette.shell('#33393C', 0.9));
  const plastic = palette.early(palette.shell('#EFE9DA', 0.5));
  const shellPaint = palette.shell('#2E3437', 0.35, 0.3, { clearcoat: 0.5 });
  const white = palette.solid('#F2F1EC', 0.5);
  const wood = palette.solid('#A57A4B', 0.7);
  const orange = palette.solid('#E9862F', 0.5, 0, { side: 2, clearcoat: 0.4 });
  const pane = palette.solid('#E3EEF0', 0.08, 0, { transparent: true, opacity: 0.22, depthWrite: false });
  const board = palette.solid('#2F6E4E', 0.55);
  const slab = (corners: Corner[], z0: number, z1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh => plate(kit, corners, z0, z1, material, parent, ...holes);
  const pipe = (points: P3[], r: number, material: MeshPhysicalMaterial, parent: Object3D, fine: number, around = 12): Mesh => tube(kit, points, r, material, parent, fine, around);
  const circle = (x: number, y: number, r: number, n = 40): Corner[] => arc(x, y, r, 0, 2 * Math.PI, n).slice(0, -1);
  const now = new Pump();

  // --- winter outside: ground, fence, thermometer -------------------------------------------------------------------------------------------------------------------------
  const garden = kit.piece('draussen');
  const [snow, grass, frosty] = [new Color('#F4F7F7'), new Color('#7F9A62'), new Color('#A9B79B')];
  const ground = palette.solid('#F4F7F7', 0.95);
  const cover = kit.box([127, 5, 116], ground, garden, [-63.5, 9, 10], 1.6);
  cover.userData.moves = true;
  kit.box([126, 8, 115], palette.solid('#7A6552', 0.95), garden, [-63, 4, 10], 0.4);
  for (const x of [-106, -40]) kit.box([10, 5, 40], palette.solid('#9FA3A1', 0.9), garden, [x, 13.4, 29], 0.6);
  const post = kit.piece('draussen');
  const caps = new Group();
  kit.ball(1, white, caps, [-87.5, 180.4, 63], [13, 2.6, 4]);
  kit.ball(1, white, caps, [-14, 11.4, 50], [16, 5, 11]);
  const load = kit.piece('draussen', [-62, 0, 0]);
  kit.box([93, 2.6, 43], palette.solid('#FBFCFC', 0.95), load, [-73, UNIT.y1 + 0.7, 29], 1.2);
  post.add(caps);
  kit.box([4, 168, 3], wood, post, [-87.5, 84 + 4, 66], 0.4);
  const outdoor = new Thermometer(kit, 'thermometerdraussen', [-91, 124, WALL.z0], { from: -18, to: 16, degree: 1.4, every: 2 }, palette.solid('#3F8C93', 0.4, 0, { clearcoat: 0.4 }), pane);

  // --- house: floor, outer wall, back wall ------------------------------------------------------------------------------------------------------------------------------------
  const floor = new FloorLayers(kit, now.floor, { tiles: 36, screed: -12 });
  const house = kit.piece('wand');
  const brick = palette.shell('#C98F6B', 0.9);
  const wool = palette.shell('#EADFAF', 0.95);
  const [front, back] = [-4, WALL.z1]; // only a piece of the wall, so that it hides nothing
  const wallOf = (x0: number, x1: number, material: MeshPhysicalMaterial): void => void kit.box([x1 - x0, WALL.top, back - front], material, house, [(x0 + x1) / 2, WALL.top / 2, (front + back) / 2], 0);
  wallOf(0, 1.2, plaster);
  wallOf(1.2, 4.6, wool);
  wallOf(4.6, 9.2, brick);
  wallOf(9.2, 10, plaster);
  kit.face(shape(box(0, WALL.x1, 0, WALL.top), [...inset(box(0, WALL.x1, 0, WALL.top), 0.7)].reverse()), cut, house, front - 0.05);
  slab(box(WALL.x1, 120, 0, WALL.top), WALL.z0, WALL.z1, plaster, house);
  kit.box([108, 7, 1.4], white, house, [66, 22, WALL.z0 - 0.7], 0.4);
  slippers(kit, 70, 42);
  const thermometer = new Thermometer(kit, 'thermometer', [20.5, 96, WALL.z0], { from: 8, to: 25, degree: 2.6, every: 1 }, orange, pane);
  const dial = new Dial(kit, [26, 62, WALL.z0], thermometer, orange, 29.6);

  // --- board that counts: electricity and air on top, what the floor gets below -----------------------------------------------------------------------------------------------
  const count = kit.piece('zaehler');
  slab(box(41, 117, 146, 174, 2.6), WALL.z0 - 1.8, WALL.z0 + 0.05, wood, count);
  slab(box(42.6, 115.4, 147.6, 172.4, 2), WALL.z0 - 2.2, WALL.z0 - 1.7, white, count);
  const yellow = palette.solid('#F0BE2C', 0.5);
  const airColour = palette.solid('#4D9AA0', 0.5);
  const bars = [yellow, airColour, orange].map((material) => {
    const mesh = kit.add(new BoxGeometry(1, 7, 1.4).translate(-0.5, 0, 0), material, count);
    mesh.userData.moves = true;
    return mesh;
  });
  const BAR = { x: 105, top: 165.6, low: 154.4 };
  slab([[111.6, 170], [107.2, 165], [109.6, 165], [108.4, 161.2], [112.8, 166.4], [110.4, 166.4]], WALL.z0 - 2.8, WALL.z0 - 2.1, black, count);
  for (let i = 0; i < 3; i++) pipe(Array.from({ length: 7 }, (_, k): P3 => [107.6 + i * 2.3 + 0.7 * Math.sin(k * 1.05), 151 + k * 1.15, WALL.z0 - 2.6]), 0.42, black, count, 14, 6);

  // --- outdoor unit: case -------------------------------------------------------------------------------------------------------------------------------------------------------------
  const away: P3 = [-62, 0, 0];
  const [caseFar, caseNear] = [kit.piece('kasten', away), kit.piece('kasten', [-62, 0, -40])];
  const whole = box(UNIT.x0, UNIT.x1, UNIT.y0, UNIT.y1, 3);
  const inner = box(UNIT.x0 + 1.4, UNIT.x1 - 1.4, UNIT.y0 + 1.4, UNIT.y1 - 1.4, 1.8);
  slab(whole, UNIT.cut, UNIT.z1, paint, caseFar, inner);
  slab(inset(whole, 0.5), UNIT.z1 - 1.3, UNIT.z1, paint, caseFar, box(-115, -62, 21, 90, 2));
  slab(box(-60, -58.8, UNIT.y0 + 1.4, UNIT.y1 - 1.4), UNIT.cut, UNIT.z1 - 1.3, paint, caseFar);
  kit.face(shape(whole, [...inner].reverse()), cut, caseFar, UNIT.cut - 0.05);
  kit.face(shape(box(-60, -58.8, UNIT.y0 + 1.4, UNIT.y1 - 1.4)), cut, caseFar, UNIT.cut - 0.05);
  slab(whole, UNIT.z0 + 1.2, UNIT.cut, paint, caseNear, inner);
  slab(whole, UNIT.z0, UNIT.z0 + 1.4, paint, caseNear, circle(FAN[0], FAN[1], 27.4, 48));
  for (const r of [27.6, 22.6, 17.6, 12.6, 7.6]) slab(circle(FAN[0], FAN[1], r + 0.45, 44), UNIT.z0 - 1.2, UNIT.z0 - 0.4, dark, caseNear, circle(FAN[0], FAN[1], r - 0.45, 44));
  for (let i = 0; i < 6; i++) kit.box([55.6, 0.9, 0.8], dark, caseNear, [FAN[0], FAN[1], UNIT.z0 - 0.7], 0.1, [0, 0, (i / 6) * Math.PI]);
  kit.bar('z', 5, 1.4, dark, caseNear, [FAN[0], FAN[1], UNIT.z0 - 1], 28);
  kit.lid(caseNear, [0, 0, -46]);

  // --- fan ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const blowAt: P3 = [0, 0, -58];
  const fan = kit.piece('ventilator', blowAt);
  const blade = palette.solid('#E6EAEA', 0.45, 0, { side: 2, clearcoat: 0.3 });
  kit.turned('z', [[-4.6, 0], [-4.2, 3.4], [-3, 5.4], [4, 5.4], [4, 0]], dark, fan, [0, 0, 0], 32);
  for (let b = 0; b < 3; b++) {
    const rows: P3[][] = Array.from({ length: 11 }, (_, i) => {
      const r = mix(5, BLADE, i / 10);
      // Broad paddles, set at an angle: they push the air towards the viewer.
      const wide = mix(0.62, 0.42, i / 10) * (1 - 0.35 * smooth(0.8, 1, i / 10));
      const lean = mix(0.75, 0.32, i / 10);
      return Array.from({ length: 9 }, (_, k): P3 => {
        const u = k / 4 - 1;
        const a = (b / 3) * 2 * Math.PI + u * wide + 0.35 * (i / 10);
        return [r * Math.cos(a), r * Math.sin(a), u * wide * r * lean * 0.62];
      });
    });
    kit.loft(rows, b ? blade : orange, fan);
  }
  const mount = kit.piece('ventilator', blowAt);
  kit.bar('z', 6, 9, steelDark, mount, [FAN[0], FAN[1], 32], 28);
  for (const x of [-4.2, 4.2]) kit.box([1.4, UNIT.y1 - UNIT.y0 - 3, 1.4], steel, mount, [FAN[0] + x, (UNIT.y0 + UNIT.y1) / 2, 35.4], 0.1);

  // --- cold side: pipe with fins ---------------------------------------------------------------------------------------------------------------------------------------------------------
  const coldPipe = kit.piece('verdampfer', [0, 0, 44]);
  pipe(EVAPORATE, 1.35, copper, coldPipe, 420, 10);
  const finBox = kit.piece('lamellen', [0, 82, 0]);
  const FINS = 34;
  const finPaint = palette.solid('#C3CCCF', 0.4, 0.6);
  const fins = new InstancedMesh(new BoxGeometry(1, AIR_ROWS[7] - AIR_ROWS[0] + 8, 5.4), finPaint, FINS);
  fins.castShadow = fins.receiveShadow = true;
  fins.frustumCulled = false;

  // --- compressor: two spirals in a pot ------------------------------------------------------------------------------------------------------------------------------------------------------
  const lift: P3 = [2, 0, -52];
  const [potFar, potNear] = [kit.piece('verdichter', lift), kit.piece('verdichter', [2, 0, -78])];
  const pot = circle(CX, CY, SHELL.r, 48);
  const potIn = circle(CX, CY, SHELL.r - 1.2, 48);
  slab(pot, SHELL.cut, SHELL.z1, shellPaint, potFar, potIn);
  slab(pot, SHELL.z1 - 0.1, SHELL.z1 + 1, shellPaint, potFar);
  slab(circle(CX, CY, SHELL.r - 1.2, 48), 31.6, 33, steelDark, potFar);
  kit.face(shape(pot, [...potIn].reverse()), cut, potFar, SHELL.cut - 0.05);
  kit.box([20, 3, 14], steelDark, potFar, [CX, UNIT.y0 + 3, 28], 0.4);
  kit.box([12, 9, 5], steelDark, potFar, [CX, UNIT.y0 + 7.2, 31], 0.6);
  slab(pot, SHELL.z0 + 4, SHELL.cut, shellPaint, potNear, potIn);
  kit.turned('z', [[0, 0], [0.4, SHELL.r - 3.4], [2, SHELL.r - 0.8], [4.1, SHELL.r], [4.1, SHELL.r - 1.2], [2.6, SHELL.r - 2], [1.4, SHELL.r - 4], [1.2, 0]], shellPaint, potNear, [CX, CY, SHELL.z0], 48);
  kit.lid(potNear, [0, 0, -34]);
  const wall = (turned: boolean): Corner[] => {
    const n = 110;
    const side = (off: number): Corner[] => Array.from({ length: n + 1 }, (_, i): Corner => {
      const [x, y] = spiral(mix(SCROLL.from, SCROLL.to, i / n), off);
      return turned ? [-x, -y] : [x, y];
    });
    return [...side(SCROLL.thick / 2), ...side(-SCROLL.thick / 2).reverse()];
  };
  const still = kit.piece('spirale', lift);
  kit.put(still, CX, CY, 0);
  slab(wall(false), 22.6, 31.8, steelDark, still);
  const moving = kit.piece('spirale', lift);
  slab(wall(true), 22.4, 31.5, palette.solid('#F0F1EF', 0.4, 0.2), moving);

  // --- valve, electronics ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const valve = kit.piece('ventil', [0, -6, -34]);
  const brass = palette.early(palette.shell('#CDA24C', 0.35, 0.8));
  kit.turned('x', [[-6, 1.9], [-4, 3], [-1, 3], [-0.6, 1], [0.6, 1], [1, 3], [4, 3], [6, 1.9]], brass, valve, VALVE, 24);
  kit.rod([VALVE[0], VALVE[1] + 7, VALVE[2]], [VALVE[0], VALVE[1] + 1.3, VALVE[2]], 0.9, steel, valve, 14, 0.25);
  kit.bar('y', 2.6, 5, black, valve, [VALVE[0], VALVE[1] + 8.6, VALVE[2]], 22);
  const brain = kit.piece('steuerung', [0, 60, -10]);
  kit.box([22, 16, 0.9], board, brain, [-42, 90, 40], 0.1);
  for (const [x, y, w, h] of [[-48, 92, 5, 5], [-41, 93, 4, 4], [-35, 90, 4, 7], [-43, 86, 7, 2.4]]) kit.box([w, h, 1.4], black, brain, [x, y, 39.2], 0.2);
  const lamp = palette.solid('#7BE08A', 0.4, 0, { emissive: '#4FD067', emissiveIntensity: 0 });
  kit.bar('z', 0.8, 0.8, lamp, brain, [-50, 96, 39.3], 12);
  pipe([[-44, 82, 40], [-46, 72, 36], [-50, 60, 33], [-48, 54, 31]], 0.45, black, brain, 30, 6);
  pipe([[-52, 88, 40], [-58, 86, 38], [-74, 84, 36.6], [-84.8, 78, 36.4], [-84.8, 66, 34]], 0.45, black, brain, 40, 6);

  // --- pipes of the refrigerant between the two boxes ------------------------------------------------------------------------------------------------------------------------------------------------
  const split = HOT.findIndex(([x]) => x > -26);
  const hotPipe = kit.piece('heissgas');
  pipe(HOT.slice(3, split + 1), 1.5, copper, hotPipe, 70);
  pipe(HOT.slice(split), 1.9, wrap, hotPipe, 60);
  const backPipe = kit.piece('fluessig');
  const turnAt = LIQUID.findIndex(([x]) => x < -25);
  pipe(LIQUID.slice(0, turnAt + 1), 1.7, wrap, backPipe, 60);
  pipe(LIQUID.slice(turnAt), 1.35, copper, backPipe, 60);
  pipe(COLD_IN, 1.35, copper, kit.piece('verdampfer'), 24);
  pipe(SUCTION, 1.7, copper, kit.piece('sauggas'), 50);

  // --- indoor unit --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [boxFar, boxNear] = [kit.piece('inneneinheit', [84, 0, 0]), kit.piece('inneneinheit', [84, 0, -34])];
  const hull = box(INNER.x0, INNER.x1, INNER.y0, INNER.y1, 2.6);
  const hollow = box(INNER.x0 + 1.4, INNER.x1 - 1.4, INNER.y0 + 1.4, INNER.y1 - 1.4, 1.6);
  slab(hull, INNER.cut, INNER.z1, paint, boxFar, hollow);
  slab(inset(hull, 0.6), INNER.z1 - 1.2, INNER.z1, paint, boxFar);
  kit.face(shape(hull, [...hollow].reverse()), cut, boxFar, INNER.cut - 0.05);
  slab(hull, INNER.z0 + 1, INNER.cut, paint, boxNear, hollow);
  slab(hull, INNER.z0, INNER.z0 + 1.4, paint, boxNear);
  slab(box(66, 92, 96, 108, 1.8), INNER.z0 - 0.8, INNER.z0 + 0.1, dark, boxNear);
  kit.bar('z', 1, 0.8, lamp, boxNear, [87, 102, INNER.z0 - 1], 14);
  kit.bar('z', 2.6, 1.6, steel, boxNear, [74, 102, INNER.z0 - 1.2], 24);
  kit.lid(boxNear, [0, 0, -40]);
  const exchanger = kit.piece('waermetauscher');
  const sheet = palette.solid('#C3CCCF', 0.4, 0.6);
  pipe(CONDENSE, 1.45, copper, exchanger, 320, 10);
  const waterUp = bends([[PUMP[0], 77, PLATE.water], [PLATE.near, 77, PLATE.water], ...[87, 97, 107, 117, 127].flatMap((y, i): P3[] => (i % 2 ? [[PLATE.far, y, PLATE.water], [PLATE.near, y, PLATE.water]] : [[PLATE.near, y, PLATE.water], [PLATE.far, y, PLATE.water]])), [96, 127, PLATE.water]], 4.6);
  pipe(waterUp, 1.6, copper, exchanger, 340, 10);
  for (let i = 0; i < 5; i++) kit.box([0.4, 63, 13], sheet, exchanger, [57 + i * 6.5, 104.6, 43], 0);
  pipe(SUPPLY.slice(4), 1.7, copper, kit.piece('vorlauf'), 60);
  pipe(RETURN, 1.7, copper, kit.piece('ruecklauf'), 60);
  const pump = new Circulator(kit, PUMP, dark, orange);
  const snake = kit.piece('heizrohr', [0, SINK.pipe, 0]);
  pipe(SNAKE, 1.75, plastic, snake, 330, 10);
  for (const x of [40, 80])
    for (const z of [42, 27, 12, -3, -18, -33]) {
      kit.box([2.4, 0.5, 5.6], steelDark, snake, [x, 14.6, z], 0.1);
      for (const s of [-1, 1]) kit.box([2.4, 3.6, 0.5], steelDark, snake, [x, 12.8, z + s * 2.5], 0.1);
    }

  kit.bake();

  // --- everything that lives -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  finBox.add(fins);
  const drop = palette.solid('#FFFFFF', 0.25);
  const stream = new Rods(course, now.water.warm.length, 1.02, drop);
  kit.piece('wasser').add(stream.mesh);
  const cooler = new Rods(round, 330, 0.95, drop);
  const juice = kit.piece('kaeltemittel');
  juice.add(cooler.mesh);
  const POCKET = { many: 7, rounds: 3 };
  const beads = new InstancedMesh(new SphereGeometry(1, 12, 8), drop, POCKET.many * POCKET.rounds * 2);
  beads.frustumCulled = false;
  beads.setColorAt(0, new Color());
  kit.piece('kaeltemittel', lift).add(beads);
  const warmth = new RisingWarmth(80, [16, 114], [-40, 52]);
  const [mild, chilled] = [new Specks(70, '#7DB7BB', '#7DB7BB', 0.8), new Specks(90, '#1E6378', '#1E6378', 0.8)];
  const flakes = new Specks(110, '#FFFFFF', '#FFFFFF', 0.35);
  for (const s of [warmth.points, mild.points, chilled.points, flakes.points]) root.add(s);

  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let lent = false;
  let riding: number | null = null;

  // --- the ride: one round of the refrigerant while everything runs evenly ------------------------------------------------------------------------------------------------------------------------------------------------------------
  const STOPS = [0, 0.16, 0.3, 0.44, 0.56, 0.72, 0.86, 1];
  const marks = [AT.air + 26, AT.air + 250, AT.suction + 24, AT.squeeze + 44, round.long + AT.plate - 78, round.long + AT.plate + 120, round.long + AT.valve, round.long + AT.air + 26];
  let even: Pump | null = null;
  const wayAt = (s: number): number => {
    let i = 0;
    while (i < STOPS.length - 2 && s > STOPS[i + 1]) i++;
    return mix(marks[i], marks[i + 1], clamp((s - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
  };
  /** The drop inside the spirals: it lies in a pocket of gas and goes inwards with it. */
  const squeezed = (s: number): { at: P2; z: number; turn: number } | null => {
    const w = wayAt(s);
    if (w < AT.squeeze || w > round.long) return null;
    const u = (w - AT.squeeze) / (round.long - AT.squeeze);
    const turns = clamp((u - 0.14) / 0.74) * 1.5;
    const turn = -(SCROLL.to - 2 * Math.PI) - Math.PI / 2 + 0.001 + 2 * Math.PI * turns;
    const pocket = inPocket(turn, Math.floor(turns + 0.0005), 0.5, 0);
    const inPlace: P2 = pocket ? pocket.at : [0, 0];
    if (u < 0.14) {
      // Once round the outside to the place where the pocket closes.
      const [r, a] = [Math.hypot(...inPlace), Math.atan2(inPlace[1], inPlace[0])];
      const t = u / 0.14;
      const from = -Math.PI;
      return { at: [mix(11.6, r, t) * Math.cos(mix(from, a, t)), mix(11.6, r, t) * Math.sin(mix(from, a, t))], z: mix(27, 24.4, t), turn };
    }
    const out = smooth(0.88, 1, u);
    return { at: [inPlace[0] * (1 - out), inPlace[1] * (1 - out)], z: mix(24.4, 34, out), turn };
  };
  const rideAt = (s: number): Pump => {
    if (!even) {
      even = new Pump();
      even.knob = 0.8;
      even.winter = 0.6;
      for (let i = 0; i < 75 * 60; i++) even.step(1 / 60);
    }
    const p = even.copy();
    const gone = wayAt(s) - marks[0];
    const time = gone / 34;
    Object.assign(p, { gone, time: even.time + time, spin: time * 5.2, way: time * 60, turn: squeezed(s)?.turn ?? time * 3.4 });
    p.water.gone = (time * 60) % course.long;
    for (let i = 0; i < p.water.warm.length; i++) p.water.warm[i] = even.water.at(p.water.place(i));
    return p;
  };

  const matrix = new Matrix4();
  const colour = new Color();

  const arrange = (): void => {
    const p = riding === null ? now : rideAt(riding);
    const { time } = p;
    const seen = phases.cut > 0.02;
    stream.mesh.visible = cooler.mesh.visible = beads.visible = seen;
    if (seen) {
      stream.draw(p.water.gone, (i, s, out) => {
        out.warm = p.water.warm[i];
        if (s > PLACE.floor && s < PLACE.back) out.up = SINK.pipe * phases.apart;
      });
      cooler.draw(p.gone, (i, s, out) => {
        const { warm, gas } = refrigerant(p, s);
        out.warm = warm;
        // Liquid fills the pipe, gas is thin: only loose small bits. In the spirals the pockets are drawn instead.
        const isGas = noise(i + 300) < gas;
        if (isGas) Object.assign(out, { long: 0.3, thick: 0.72 });
        const hidden = s > AT.squeeze - 2 || s < 6 || (phases.apart > 0.02 && s > AT.air && s < AT.suction);
        if (hidden) out.thick = out.long = 0;
      });
      const { warm: enter } = refrigerant(p, AT.squeeze);
      const { warm: leave } = refrigerant(p, round.long - 1);
      for (let r = 0; r < POCKET.rounds; r++)
        for (let k = 0; k < POCKET.many; k++)
          for (const side of [0, 1]) {
            const i = (r * POCKET.many + k) * 2 + side;
            const b = inPocket(p.turn, r, (k + 1) / (POCKET.many + 1), side);
            const size = b ? Math.min(0.92, b.room * 0.42) : 0;
            matrix.makeScale(size, size, size);
            if (b) matrix.setPosition(CX + b.at[0], CY + b.at[1], 24.4);
            beads.setMatrixAt(i, matrix);
            beads.setColorAt(i, heatColour(b ? mix(leave, enter, clamp((b.t - SCROLL.from) / (SCROLL.to - SCROLL.from)) ** 0.8) : 0, colour));
          }
      beads.instanceMatrix.needsUpdate = true;
      beads.instanceColor!.needsUpdate = true;
    }

    // Compressor, fan, pump
    const [ox, oy] = orbit(p.turn);
    kit.put(moving, CX + ox, CY + oy, 0);
    kit.put(fan, FAN[0], FAN[1], FAN[2], p.spin);
    pump.turn(p.way);
    lamp.emissiveIntensity = p.on ? 1.4 : 0;

    // Fins, and ice that closes the gaps between them
    const gap = (AIR_LEFT - AIR_RIGHT - 5) / (FINS - 1);
    for (let i = 0; i < FINS; i++) fins.setMatrixAt(i, matrix.makeScale(mix(0.28, gap * 0.93, p.ice * (0.85 + 0.15 * noise(i))), 1, 1 + 0.4 * p.ice).setPosition(AIR_RIGHT + 2.5 + i * gap, (AIR_ROWS[0] + AIR_ROWS[7]) / 2, COIL_Z + 2.4 - p.ice));
    fins.instanceMatrix.needsUpdate = true;
    finPaint.color.set('#C3CCCF').lerp(snow, p.ice);
    finPaint.metalness = 0.6 * (1 - p.ice);

    // Winter or not
    const cold = 1 - smooth(-1, 4, p.outside);
    ground.color.copy(grass).lerp(frosty, smooth(0, 0.4, cold)).lerp(snow, smooth(0.4, 1, cold));
    caps.visible = load.visible = cold > 0.5;
    outdoor.set(p.outside);
    thermometer.set(p.room);
    dial.set(p.knob, wishOf(p.knob), p.on);
    floor.draw(p.floor, phases);

    // What warmth comes from where
    const carry = p.work > 0.01 ? p.carry : 0;
    const lengths = [p.power, carry, p.power + carry].map((w) => Math.max(0.05, w * WATT));
    [[BAR.x, BAR.top], [BAR.x - lengths[0], BAR.top], [BAR.x, BAR.low]].forEach(([x, y], i) => {
      bars[i].position.set(x, y, WALL.z0 - 2.8);
      bars[i].scale.x = lengths[i];
    });

    // Air: in through the fins, out through the fan, colder than before
    warmth.draw(time, clamp((p.floor.mean() - p.room) / 9) * (1 - phases.apart));
    const wind = p.blow * (1 - phases.apart);
    for (const [specks, from, to, start] of [[mild, 92, COIL_Z, 0], [chilled, COIL_Z, -52, 400]] as [Specks, number, number, number][]) {
      for (let i = 0; i < specks.count; i++) {
        const t = (p.spin * 0.11 * (0.8 + 0.4 * noise(i + start)) + noise(i + start + 50)) % 1;
        const z = mix(from, to, t);
        const [a, r] = [2 * Math.PI * noise(i + start + 9), Math.sqrt(noise(i + start + 21))];
        // Drawn together at the fan, spread out in front of it, sinking a little because cold air is heavy.
        const wide = z > 30 ? mix(24, 30, clamp((z - 30) / 50)) : 24 + Math.max(0, -z) * 0.16;
        specks.put(i, FAN[0] + wide * r * Math.cos(a), FAN[1] + wide * r * Math.sin(a) - (start ? 9 * t * t : 0), z, 3.8, 0.85 * wind * Math.min(1, Math.sin(Math.PI * t) * 2.2));
      }
      specks.points.visible = wind > 0.01;
      specks.done();
    }
    for (let i = 0; i < flakes.count; i++) {
      const t = (time * (0.07 + 0.03 * noise(i)) + noise(i + 20)) % 1;
      flakes.put(i, mix(-124, -3, noise(i + 2)) + 3 * Math.sin(time * 0.6 + i), mix(172, 12, t), i % 2 ? mix(-46, 1, noise(i + 6)) : mix(54, 64, noise(i + 6)), 1.5 + 0.8 * noise(i), (i % 2 && riding !== null ? 0 : 0.95) * cold * Math.min(1, 8 * t, 8 * (1 - t)) * (1 - phases.apart));
    }
    flakes.points.visible = cold > 0.01;
    flakes.done();
    kit.setPhases(phases);
  };

  /** Where the knob goes when it is switched on again, also after a ride. */
  let wish = 0.7;
  arrange();

  return {
    root,
    home: {
      direction: [1.1, 3, -8], target: [-1 * SCALE, 86 * SCALE, 8 * SCALE], size: [262 * SCALE, 214 * SCALE],
      apartZoom: 0.42, apartShift: [4 * SCALE, -6 * SCALE, 0],
    },
    footprint: [128 * SCALE, 66 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      lent = false;
      now.knob = on ? now.knob || wish : 0;
    },
    input(control, value) {
      if (control === 'waerme') {
        now.knob = clamp(value);
        wish = now.knob || 0.7;
        lent = false;
      }
      if (control === 'winter') now.winter = clamp(value);
    },
    value: (control) => (control === 'waerme' ? now.knob : control === 'winter' ? now.winter : 0),
    step(dt) {
      if (riding !== null || now.idle) return false;
      now.step(dt);
      arrange();
      return true;
    },
    setExperiment(on) {
      now.fan = !on;
      if (on && !now.on) {
        now.knob = 0.8;
        lent = true;
      } else if (!on && lent) {
        now.knob = 0;
        lent = false;
      }
    },
    pathAt(s, out) {
      const inside = squeezed(clamp(s));
      if (inside) out.set(CX + inside.at[0], CY + inside.at[1], inside.z);
      else round.at(wayAt(clamp(s)), out);
      return out.multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      riding = s;
      arrange();
    },
  };
}
