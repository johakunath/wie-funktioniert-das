import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Mesh, RingGeometry, TorusGeometry, Vector3 } from 'three';
import { Hose, Track, line, shape, still, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, glow } from '../../engine/light';
import { Lorry, box } from '../../engine/lorry';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { FIRE, FULL, GUIDE, HIT, OUTLET, PIVOT, REACH, ROUND, SHRINK, START_AIM, SUCTION, TANK, TICK, VOLUTE, WHEEL, airtime, angleOf, blade, calm, casing, flow, flying, level, muzzle, parked, radius, riser, round, shot, step as advance, type Drop, type Engine } from './motion';

const SCALE = 0.92; // one metre in the hall
const BLUE: [string, string] = ['#A6D9EE', '#2F93C8'];
/** The lorry is red already, so its cut edges are yellow. Only here. */
const CUT_YELLOW = '#FFC21F';
const [PX, PY] = WHEEL.at;
const DEEP = 0.15; // half the width of the pump
const chance = (i: number): number => (((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1;
const turned = (a: number, r: number): P2 => [PX + r * Math.cos(a), PY + r * Math.sin(a)];

/** Small fire engine with a water tank, metres. The cab is on the left (+x), the jet flies to the right. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  cut.color.set(CUT_YELLOW);
  root.scale.setScalar(SCALE);
  const red = palette.shell('#C8281E', 0.32, 0, { side: 2, clearcoat: 0.8 });
  const white = palette.shell('#EFEDE6', 0.38, 0, { side: 2, clearcoat: 0.4 });
  const lining = palette.shell('#A9B1B3', 0.6, 0.2, { side: 2 });
  const shutter = palette.shell('#C3CACC', 0.35, 0.65, { side: 2 });
  const groove = palette.shell('#8C979B', 0.5, 0.5);
  const plastic = palette.shell('#DFE6E6', 0.45, 0, { side: 2 });
  const iron = palette.solid('#4F595D', 0.5, 0.35);
  const housing = palette.solid('#8E999D', 0.42, 0.55, { side: 2 });
  const bronze = palette.solid('#B7783A', 0.36, 0.55, { side: 2 });
  const pipe = palette.early(palette.shell('#B4BABD', 0.3, 0.8));
  const canvas = palette.solid('#D8CDB6', 0.85);
  const rubber = palette.solid('#2B3032', 0.85);
  const amber = palette.solid('#E08A2E', 0.4, 0, { clearcoat: 0.5 });
  const signal = palette.solid('#2456C8', 0.15, 0, { clearcoat: 1, emissive: '#3C7BFF', emissiveIntensity: 0 });
  const hydrantRed = palette.solid('#B5352B', 0.4, 0, { clearcoat: 0.5 });
  const wood = palette.solid('#7A5436', 0.85, 0, { emissive: '#E04A08', emissiveIntensity: 0 });
  const press = { value: 0.55 };
  const pumped = { value: 0 };
  const water = palette.liquid(BLUE[0], BLUE[1], press);
  water.transparent = true;
  water.opacity = 0.72;
  water.depthWrite = false;
  const rushing = { value: 0 };
  const streaming = palette.liquid(BLUE[0], BLUE[1], pumped, rushing, 0.55);
  const spray = palette.solid('#BFE6F5', 0.12, 0, { transparent: true, opacity: 0.88, side: 2, clearcoat: 1, emissive: '#5DB4DA', emissiveIntensity: 0.35 });
  const lorry = new Lorry(kit);

  // --- chassis, cab, body -------------------------------------------------------------------------------------------------
  const frame = kit.piece('rahmen');
  for (const z of [-0.38, 0.38]) kit.box([5.3, 0.2, 0.08], iron, frame, [0.3, 0.86, z], 0.01);
  for (const x of [-2.2, -1.4, 0.2, 1.4, 2.7]) kit.box([0.08, 0.15, 0.7], iron, frame, [x, 0.86, 0], 0);
  for (const s of [-1, 1]) {
    lorry.slab([[-1.4, 0.62], [-1.4, 0.99, 0.2], [-0.1, 0.99, 0.2], [-0.1, 0.62], [-0.13, 0.62], [-0.13, 0.965, 0.18], [-1.37, 0.965, 0.18], [-1.37, 0.62]], s * 0.84 - 0.2, s * 0.84 + 0.2, rubber, frame);
    kit.box([1.0, 0.42, 0.36], steelDark, frame, [0.95, 0.72, s * 0.76], 0.03);
    kit.box([0.6, 0.34, 0.36], steelDark, frame, [-1.95, 0.8, s * 0.76], 0.03);
  }
  const wheels = kit.piece('raeder', [0, -0.45, 0]);
  for (const s of [-1, 1]) for (const x of [2.42, -0.75]) lorry.wheel(wheels, x, s * 0.86, s, 0.48, 0.3);
  for (const x of [2.42, -0.75]) kit.bar('z', 0.06, 1.6, steelDark, wheels, [x, 0.48, 0], 20);
  const cab = kit.piece('fahrerhaus', [0.75, 0.1, 0]);
  lorry.cab(cab, { back: 1.62, front: 3.25, low: 0.46, floor: 1, sill: 1.7, roof: 2.62, half: 1.02, paint: red, bumper: white, beacon: amber, signal });
  for (const s of [-1, 1]) kit.box([1.52, 0.13, 0.012], white, cab, [2.42, 1.27, s * 1.049], 0);

  const [BACK, FRONT, LOW, TOP, HALF] = [-2.5, 1.54, 1.02, 2.75, 1.02];
  const UP: P3 = [0, 2.35, 0];
  const [body, bodyNear] = [kit.piece('aufbau', UP), kit.piece('aufbau', [0, 2.35, -0.6])];
  lorry.split(box(BACK, FRONT, LOW, LOW + 0.05), HALF, lining, body, bodyNear);
  lorry.split(box(BACK, FRONT, TOP - 0.05, TOP), HALF, red, body, bodyNear);
  lorry.split(box(BACK, BACK + 0.05, LOW + 0.05, TOP - 0.05), HALF, red, body, bodyNear);
  lorry.split(box(FRONT - 0.05, FRONT, LOW + 0.05, TOP - 0.05), HALF, red, body, bodyNear);
  const doors: [number, number][] = [[0.42, 1.44], [-1.14, 0.3], [-2.4, -1.26]];
  for (const [s, g] of [[1, body], [-1, bodyNear]] as const) {
    lorry.slab(box(BACK, FRONT, LOW, TOP), s * HALF - 0.02, s * HALF + 0.02, red, g);
    // The lining is what one sees from inside.
    if (s > 0) kit.box([FRONT - BACK - 0.1, TOP - LOW - 0.1, 0.01], lining, g, [(FRONT + BACK) / 2, (TOP + LOW) / 2, HALF - 0.026], 0);
    kit.box([FRONT - BACK, 0.13, 0.012], white, g, [(FRONT + BACK) / 2, 1.12, s * (HALF + 0.026)], 0);
    for (const [x0, x1] of doors) {
      kit.box([x1 - x0, 1.32, 0.02], shutter, g, [(x0 + x1) / 2, 1.93, s * (HALF + 0.025)], 0.004);
      for (let i = 1; i < 14; i++) kit.box([x1 - x0 - 0.02, 0.009, 0.006], groove, g, [(x0 + x1) / 2, 1.27 + i * 0.094, s * (HALF + 0.036)], 0);
      kit.box([0.3, 0.03, 0.03], black, g, [(x0 + x1) / 2, 1.33, s * (HALF + 0.045)], 0.01);
    }
    for (const y of [1.3, 1.45]) kit.box([0.015, 0.1, 0.16], amber, g, [BACK - 0.008, y, s * 0.86], 0);
  }
  kit.lid(bodyNear, [0, 0.1, -0.9]);

  const ladder = kit.piece('leiter', [0.2, 2.75, 0]);
  for (const z of [0.28, 0.68]) kit.box([3.0, 0.07, 0.035], chrome, ladder, [0, 2.87, z], 0.008);
  for (let i = 0; i < 11; i++) kit.bar('z', 0.016, 0.4, chrome, ladder, [-1.4 + i * 0.28, 2.87, 0.48], 12);
  for (const x of [-1.1, 1.1]) kit.box([0.06, 0.09, 0.6], black, ladder, [x, 2.79, 0.48], 0.01);

  // --- tank ---------------------------------------------------------------------------------------------------------------------
  const A_TANK: P3 = [0.35, 0.72, 0];
  const [tank, tankNear] = [kit.piece('tank', A_TANK), kit.piece('tank', [0.35, 0.72, -0.5])];
  const w = 0.045;
  const hull = shape([[TANK.back - w, TANK.floor - w, 0.06], [TANK.front + w, TANK.floor - w, 0.06], [TANK.front + w, TANK.roof + w, 0.06], [TANK.back - w, TANK.roof + w, 0.06]], box(TANK.back, TANK.front, TANK.floor, TANK.roof));
  lorry.split(hull, TANK.half, plastic, tank, tankNear);
  for (const [s, g] of [[1, tank], [-1, tankNear]] as const) lorry.slab(box(TANK.back - w, TANK.front + w, TANK.floor - w, TANK.roof + w), s * (TANK.half + w / 2) - w / 2, s * (TANK.half + w / 2) + w / 2, plastic, g);
  kit.bar('y', 0.2, 0.06, plastic, tank, [0.9, TANK.roof + 0.07, 0.35], 28);
  kit.lid(tankNear, [0, 0.1, -0.8]);
  const baffle = kit.piece('schwallwand', [0.35, 0.72, -2.1]);
  for (const x of [0.1, 0.72]) {
    const holes = [[0.22, 0.25], [0.5, 0.25], [0.36, 0.6]].map(([z, y]) => Array.from({ length: 16 }, (_, i): Corner => [z + 0.1 * Math.cos((i * Math.PI) / 8), TANK.floor + y + 0.1 * Math.sin((i * Math.PI) / 8)]));
    kit.add(new ExtrudeGeometry(shape([[0.004, TANK.floor], [TANK.half, TANK.floor], [TANK.half, TANK.floor + 0.8], [0.004, TANK.floor + 0.8]], ...holes), { depth: 0.022, bevelEnabled: false }).rotateY(-Math.PI / 2), housing, baffle, [x, 0, 0]);
  }
  const pool = kit.piece('wasser', A_TANK);
  const bulk = kit.add(still(new BoxGeometry(TANK.front - TANK.back, 1, TANK.half - 0.004).translate((TANK.front + TANK.back) / 2, 0.5, TANK.half / 2 + 0.002)), water, pool);
  bulk.userData.moves = true;
  bulk.castShadow = false;
  bulk.renderOrder = 2;
  const pour = kit.bar('y', 0.035, 1, spray, pool, [-0.4, 0, 0.16], 14);
  pour.userData.moves = true;

  // --- pump: the wheel throws the water outwards, fixed vanes and the snail collect it --------------------------------------------------------
  const A_PUMP: P3 = [-0.55, 0.5, 0];
  const spiral = (more: number, from = 0): P2[] => Array.from({ length: 49 }, (_, i) => {
    const phi = mix(from, ROUND, i / 48);
    return turned(VOLUTE.tongue - phi, casing(phi) + more);
  });
  const end = casing(ROUND);
  const T = 0.036;
  const corners = (points: P2[]): Corner[] => points.map(([x, y]): Corner => [x, y]);
  const chamber = corners([...spiral(0), [PX - end, PY + VOLUTE.top], [PX - VOLUTE.inner, PY + VOLUTE.top], [PX - VOLUTE.inner, PY + 0.14]]);
  const rim = corners([...spiral(T, 0.41), [PX - end - T, PY + VOLUTE.top], [PX - VOLUTE.inner + T, PY + VOLUTE.top]]);
  const [pump, pumpNear] = [kit.piece('pumpe', A_PUMP), kit.piece('pumpe', [-1.75, 0.35, -0.5])];
  lorry.split(shape(rim, chamber), DEEP, housing, pump, pumpNear);
  lorry.slab(shape(rim, Array.from({ length: 24 }, (_, i) => turned((i * Math.PI) / 12, WHEEL.eye + 0.01))), DEEP, DEEP + 0.03, housing, pump);
  lorry.slab(rim, -DEEP - 0.03, -DEEP, housing, pumpNear);
  kit.bar('z', 0.1, 0.08, housing, pumpNear, [PX, PY, -DEEP - 0.06], 28);
  for (let i = 0; i < 10; i++) {
    const [x, y] = turned(2.3 - i * 0.55, casing(0.5 + i * 0.55) + 0.01);
    kit.bar('z', 0.016, 0.03, steelDark, pumpNear, [x, y, -DEEP - 0.04], 6);
  }
  const mouth = [PX + OUTLET[0], PY + VOLUTE.top];
  kit.box([0.26, 0.05, 0.36], steelDark, pump, [mouth[0], mouth[1] + 0.02, 0.19], 0.008);
  for (const x of [-0.25, 0.25]) kit.box([0.14, 0.12, 0.2], iron, pump, [PX + x, PY - 0.52 + (x > 0 ? 0.04 : 0), 0.08], 0.01);
  kit.lid(pumpNear, [0, 0.05, -0.6]);
  const guides = kit.piece('leitrad', A_PUMP);
  /** Curved blade seen from the front, `lean` radians from its inner to its outer end. */
  const vane = (r0: number, r1: number, at: (f: number) => number, thick: number): Corner[] => {
    const edge = (side: number): P2[] => Array.from({ length: 9 }, (_, i) => {
      const f = i / 8;
      const r = mix(r0, r1, f);
      return turned(at(f) + (side * thick * (0.35 + Math.sin(Math.PI * Math.min(1, f * 0.9 + 0.1)) * 0.65)) / r, r);
    });
    return corners([...edge(-1), ...edge(1).reverse()]);
  };
  for (let i = 0; i < GUIDE.vanes; i++) lorry.slab(vane(GUIDE.from, GUIDE.to, (f) => (i / GUIDE.vanes) * 2 * Math.PI - GUIDE.sweep * f, 0.017), 0.004, DEEP, steelDark, guides);
  const inside = kit.piece('wasser', A_PUMP);
  {
    // Water between the wheel and the casing, with streaks that run round and out.
    const [at, along, index]: [number[], number[], number[]] = [[], [], []];
    let way = 0;
    const row = (a: P2, b: P2, more: number): void => {
      way += more;
      at.push(...a, 0.06, ...b, 0.06);
      along.push(way, way);
      const n = at.length / 3;
      if (n > 2) index.push(n - 4, n - 2, n - 3, n - 3, n - 2, n - 1);
    };
    for (let i = 0; i <= 72; i++) {
      const phi = mix(-0.28, ROUND, i / 72);
      const a = VOLUTE.tongue - phi;
      row(turned(a, WHEEL.out - 0.01), turned(a, phi < 0 ? VOLUTE.inner : casing(phi)), i ? 0.024 : 0);
    }
    const strip = new BufferGeometry();
    for (let i = 0; i <= 8; i++) row([PX - VOLUTE.inner, PY + (VOLUTE.top * i) / 8], [PX - end, PY + (VOLUTE.top * i) / 8], i ? 0.03 : 0);
    strip.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    strip.setAttribute('along', new BufferAttribute(new Float32Array(along), 1));
    strip.setIndex(index);
    strip.computeVertexNormals();
    kit.add(strip, streaming, inside).castShadow = false;
    kit.add(still(new RingGeometry(0.02, WHEEL.out, 48, 1).rotateY(Math.PI)), water, inside, [PX, PY, 0.1]).castShadow = false;
  }
  const wheel = kit.piece('laufrad', [-0.55, 0.5, -1.1]);
  {
    const local = (c: Corner[]): Corner[] => c.map(([x, y]): Corner => [x - PX, y - PY]);
    const ring = (r: number): Corner[] => Array.from({ length: 48 }, (_, i): Corner => [r * Math.cos((i * Math.PI) / 24), r * Math.sin((i * Math.PI) / 24)]);
    lorry.slab(shape(ring(WHEEL.out), ring(WHEEL.eye)), 0.115, 0.135, bronze, wheel);
    for (let i = 0; i < WHEEL.blades; i++) lorry.slab(local(vane(WHEEL.eye, WHEEL.out, (f) => (i / WHEEL.blades) * 2 * Math.PI + blade(f), 0.012)), 0, 0.12, bronze, wheel);
    for (let i = 0; i < 3; i++) kit.box([WHEEL.eye + 0.01, 0.018, 0.04], bronze, wheel, [0.065 * Math.cos(i * 2.094), 0.065 * Math.sin(i * 2.094), 0.03], 0, [0, 0, i * 2.094]);
    kit.bar('z', 0.036, 0.1, steel, wheel, [0, 0, 0.03], 20);
    kit.bar('z', 0.018, 0.02, steelDark, wheel, [0, 0, -0.03], 6);
  }

  // --- the pipes, the shaft ---------------------------------------------------------------------------------------------------------------
  const A_SUCTION: P3 = [-0.1, 0.6, 0];
  const suction = new Hose(kit, 'saugrohr', 0.095, pipe, BLUE, kit.piece(null, A_SUCTION), 48);
  suction.lay(SUCTION);
  const collar = kit.piece('saugrohr', A_SUCTION);
  kit.bar('x', 0.125, 0.03, steelDark, collar, [TANK.back - 0.07, 1.68, 0], 28);
  const A_RISER: P3 = [-0.55, 1.0, 0];
  const rise = new Hose(kit, 'druckrohr', 0.068, pipe, BLUE, kit.piece(null, A_RISER), 64);
  const shaft = kit.piece('welle', [0.2, 0.36, -0.3]);
  kit.bar('x', 0.032, 2.9, steel, shaft, [0, 0, 0], 20);
  for (const x of [-1.38, -0.5, 0.4, 1.38]) {
    kit.bar('x', 0.06, 0.05, steelDark, shaft, [x, 0, 0], 20);
    kit.box([0.06, 0.15, 0.04], steelDark, shaft, [x, 0, 0], 0.004);
  }
  const gears = kit.piece('getriebe', [-0.55, 0.36, 0.3]);
  kit.box([0.36, 0.74, 0.22], iron, gears, [PX, 1.42, 0.62], 0.05);
  kit.bar('z', 0.03, 0.46, steel, gears, [PX, PY, 0.32], 18);
  kit.bar('x', 0.075, 0.06, steelDark, gears, [PX + 0.2, 1.16, 0.58], 20);

  // --- monitor and nozzle on the roof ------------------------------------------------------------------------------------------------------------
  const A_GUN: P3 = [-0.75, 1.5, 0];
  const [foot, footNear] = [kit.piece('werfer', A_GUN), kit.piece('werfer', A_GUN)];
  kit.halves([[TOP - 0.02, 0.17], [TOP + 0.03, 0.17], [TOP + 0.1, 0.105], [TOP + 0.17, 0.105], [TOP + 0.17, 0.072], [TOP - 0.02, 0.072]], steelDark, foot, footNear, cut, 28, 'y');
  kit.lid(footNear, [0, 0, -0.5]);
  for (const g of [foot, footNear]) kit.put(g, PIVOT[0], 0);
  for (const z of [-0.1, 0.1]) lorry.slab([[-0.05, TOP + 0.1], [0.05, TOP + 0.1], [0.045, PIVOT[1], 0.02], [0.03, PIVOT[1] + 0.05, 0.03], [-0.03, PIVOT[1] + 0.05, 0.03], [-0.045, PIVOT[1], 0.02]], z - 0.01, z + 0.01, steelDark, foot);
  const gun = kit.piece('werfer', A_GUN);
  for (const x of [0.1, 0.5]) kit.turned('x', [[x, 0.066], [x, 0.09], [x + 0.045, 0.09], [x + 0.045, 0.066]], steelDark, gun, [0, 0, 0], 28);
  for (const z of [-0.1, 0.1]) kit.bar('z', 0.04, 0.05, steel, gun, [0, 0, z], 20);
  for (const s of [-1, 1]) kit.rod([0.02, -0.02, s * 0.1], [-0.36, -0.05, s * 0.12], 0.014, black, gun, 10);
  kit.bar('z', 0.02, 0.3, black, gun, [-0.36, -0.05, 0], 12);
  const A_NOZZLE: P3 = [-1.35, 1.7, 0];
  const LONG = REACH.nozzle - REACH.bare;
  const [nozzle, nozzleNear] = [kit.piece('duese', A_NOZZLE), kit.piece('duese', [A_NOZZLE[0], A_NOZZLE[1], -0.3])];
  kit.halves([[0.0, 0.082], [0.045, 0.082], [0.06, 0.07], [LONG - 0.02, 0.046], [LONG, 0.046], [LONG, 0.026], [LONG - 0.05, 0.027], [0.05, 0.045], [0, 0.046]], chrome, nozzle, nozzleNear, cut, 32);
  const core = kit.turned('x', [[0, 0.045], [0.05, 0.044], [LONG - 0.05, 0.026], [LONG, 0.025]], streaming, nozzle, [0, 0, 0], 24);
  const across = core.geometry.getAttribute('position');
  core.geometry.setAttribute('along', new BufferAttribute(Float32Array.from({ length: across.count }, (_, i) => across.getX(i)), 1));
  core.castShadow = false;
  core.userData.moves = true;
  kit.lid(nozzleNear, [0, 0, -0.4]);

  // --- hose rolls, hydrant ------------------------------------------------------------------------------------------------------------------------
  const rolls = kit.piece('schlaeuche', [-2.5, 0.9, 0]);
  kit.box([1.25, 0.03, 0.8], lining, rolls, [-1.22, 2.24, 0.62], 0.005);
  [-0.86, -1.3, -1.72].forEach((x, i) => {
    for (let k = 0; k < 4; k++) kit.add(new TorusGeometry(0.06 + k * 0.042, 0.02, 6, 40).scale(1, 1, 2.2), i === 1 ? hydrantRed : canvas, rolls, [x, 2.46, 0.34]);
    kit.bar('z', 0.035, 0.12, chrome, rolls, [x + 0.05, 2.66, 0.34], 16);
  });
  const hydrant = kit.piece('hydrant');
  const H: P3 = [-3.45, 0, 1.15];
  kit.add(new BoxGeometry(0.5, 0.03, 0.34), iron, hydrant, [H[0], 0.015, H[2]]);
  kit.bar('y', 0.045, 0.95, chrome, hydrant, [H[0], 0.48, H[2]], 20);
  kit.turned('y', [[0.86, 0], [0.86, 0.075], [1.06, 0.075], [1.12, 0.04], [1.12, 0]].map(([y, r]): P2 => [y, r]), hydrantRed, hydrant, [H[0], 0, H[2]], 24);
  for (const s of [-1, 1]) {
    kit.bar('x', 0.045, 0.16, hydrantRed, hydrant, [H[0] + s * 0.13, 0.96, H[2]], 20);
    kit.bar('x', 0.056, 0.04, steel, hydrant, [H[0] + s * 0.21, 0.96, H[2]], 20);
  }
  kit.bar('x', 0.016, 0.3, black, hydrant, [H[0], 1.19, H[2]], 10);
  kit.bar('y', 0.014, 0.08, black, hydrant, [H[0], 1.16, H[2]], 10);
  const IN: P3 = [BACK - 0.06, 1.62, 0.74];
  const supply = new Hose(kit, 'hydrant', 0.045, canvas, BLUE, root, 60);
  supply.lay([[H[0] + 0.22, 0.96, H[2]], [H[0] + 0.42, 0.84, H[2]], [H[0] + 0.62, 0.36, H[2] - 0.02], [H[0] + 0.72, 0.32, H[2] - 0.2], [IN[0] - 0.12, 1.3, IN[2] + 0.02], [IN[0] - 0.05, 1.6, IN[2]], IN]);
  const inlet = kit.piece('fuellrohr', [-0.1, 1.05, 0]);
  kit.bar('x', 0.06, 0.08, steel, inlet, [BACK - 0.03, IN[1], IN[2]], 20);
  const fill = new Hose(kit, 'fuellrohr', 0.045, pipe, BLUE, kit.piece(null, [-0.1, 1.05, 0]), 48);
  fill.lay([IN, [-1.9, 1.64, 0.76], [-1.15, 1.72, 0.76], [-0.8, 2.0, 0.6], [-0.72, 2.5, 0.42], [-0.62, 2.66, 0.24], [-0.42, 2.66, 0.16], [-0.4, 2.52, 0.16]]);

  // --- the fire --------------------------------------------------------------------------------------------------------------------------------------
  const hearth = kit.piece('feuer');
  kit.put(hearth, FIRE.x, 0, 0);
  kit.turned('y', [[0.1, 0], [0.1, 0.46], [0.3, 0.56], [0.3, 0.53], [0.13, 0.44], [0.13, 0]], iron, hearth, [0, 0, 0], 40);
  for (let i = 0; i < 4; i++) kit.rod([0.36 * Math.cos(i * 1.57 + 0.7), 0.14, 0.36 * Math.sin(i * 1.57 + 0.7)], [0.42 * Math.cos(i * 1.57 + 0.7), 0, 0.42 * Math.sin(i * 1.57 + 0.7)], 0.025, iron, hearth, 10);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) {
    const side = (i - 1) * 0.21;
    const long = 0.66 - 0.05 * k;
    kit.box(k % 2 ? [0.09, 0.08, long] : [long, 0.08, 0.09], wood, hearth, k % 2 ? [side, 0.18 + k * 0.083, 0] : [0, 0.18 + k * 0.083, side], 0.012, [0, (chance(k * 3 + i) - 0.5) * 0.16, 0]);
  }

  kit.bake();

  // --- what flows and floats -------------------------------------------------------------------------------------------------------------------------
  const EDGE = 9;
  const RINGS = 110;
  const jetShape = new BufferGeometry();
  const jetAt = new BufferAttribute(new Float32Array((RINGS + 1) * (EDGE + 1) * 3), 3);
  jetShape.setAttribute('position', jetAt);
  const faces: number[] = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < EDGE; j++) {
    const p = i * (EDGE + 1) + j;
    faces.push(p, p + EDGE + 1, p + 1, p + 1, p + EDGE + 1, p + EDGE + 2);
  }
  jetShape.setIndex(faces);
  const beam = kit.piece('strahl');
  const jetMesh = new Mesh(jetShape, spray);
  jetMesh.frustumCulled = false;
  jetMesh.castShadow = true;
  beam.add(jetMesh);
  const mist = new Specks(150, '#EAF8FD', '#8CCDE8', 0.45);
  const steam = new Specks(70, '#F3F6F6', '#C9D3D6', 1);
  const flames = new Specks(90, '#FFD35A', '#FF5A12', 0.9);
  const dots = new Specks(84, '#FFFFFF', '#D9F0FA', 0.25);
  beam.add(mist.points, steam.points);
  hearth.add(flames.points);
  inside.add(dots.points);
  const shine = glow(2.3, '#FF8A2B');
  shine.mesh.position.set(0, 0.95, 0);
  hearth.add(shine.mesh);

  /** Bubbles that show the way through the pump: first in the turning wheel, then round the casing. */
  const bubbles = Array.from({ length: dots.count }, (_, i) => ({ slot: Math.floor(chance(i) * WHEEL.blades) + 0.25 + 0.5 * chance(i + 50), f: chance(i + 100) * 2, a: chance(i + 200) * 6.28 }));
  const swirl = (dt: number, turn: number): void => {
    for (const b of bubbles) {
      const before = b.f;
      if (b.f < 1) b.f += dt / 0.55;
      else b.f += dt / 0.9;
      if (before < 1 && b.f >= 1) b.a = turn + (b.slot / WHEEL.blades) * 2 * Math.PI + blade(1);
      if (b.f >= 2) b.f -= 2;
    }
  };
  interface Puff { x: number; age: number; n: number; hot: boolean }
  const puffs: Puff[] = [];

  // --- state ---------------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let engine: Engine = parked();
  let on = false;
  let gas = 0;
  let aim = START_AIM;
  let off = false;
  let riding: number | null = null;
  let clock = 0;
  let idle = 99;
  let laid = NaN;
  let made = 0;
  const up = new Vector3();

  const layJet = (jet: Drop[]): void => {
    jetMesh.visible = jet.length > 1;
    let m = 0;
    if (jetMesh.visible) {
      const n = Math.min(jet.length - 1, RINGS);
      for (let i = 0; i <= RINGS; i++) {
        const k = jet.length - 1 - Math.min(i, n);
        const d = jet[k];
        const [x, y] = flying(d);
        const v = Math.hypot(...d.v);
        const [dx, dy] = [d.v[0], d.v[1] - 9.81 * d.age];
        const long = Math.hypot(dx, dy) || 1;
        up.set(-dy / long, dx / long, 0);
        // As thick as the opening it came from; it spreads on its way.
        const broken = k > 0 && d.n - jet[k - 1].n > 1.5 || (k < jet.length - 1 && jet[k + 1].n - d.n > 1.5);
        const from = Math.sqrt(d.much / TICK / Math.max(0.2, v / SHRINK) / Math.PI);
        const r = broken || i > n ? 0 : 2.9 * from * (1 + 1.1 * d.age) * (1 + 0.28 * Math.min(1, d.age * 1.4) * Math.sin(d.n * 1.9) * Math.cos(d.n * 0.73));
        for (let j = 0; j <= EDGE; j++) {
          const b = (j / EDGE) * 2 * Math.PI;
          const h = Math.cos(b) * r;
          jetAt.setXYZ(i * (EDGE + 1) + j, x + up.x * h, y + up.y * h, Math.sin(b) * r);
        }
        if (i <= n && d.age > 0.14 && i % 2 === 0 && m < 60) {
          const wide = 0.12 * d.age * (1 + 3 * from / 0.012);
          mist.put(m++, x + (chance(d.n) - 0.5) * wide, y + (chance(d.n + 0.3) - 0.6) * wide, (chance(d.n + 0.7) - 0.5) * wide, 0.05 + 0.04 * chance(d.n + 0.9), 0.75);
        }
      }
      jetAt.needsUpdate = true;
      jetShape.computeVertexNormals();
    }
    let c = 0;
    const seen = 1 - smooth(0.05, 0.3, phases.apart);
    for (const u of puffs) {
      if (u.hot && c < steam.count) steam.put(c++, u.x + (chance(u.n) - 0.5) * (0.5 + 0.5 * u.age), 0.45 + 1.5 * (1 - Math.exp(-u.age * 1.1)), (chance(u.n + 0.4) - 0.5) * 0.6, 0.3 + 0.55 * u.age, 0.42 * seen * (1 - u.age / 1.8));
      else if (!u.hot && m < mist.count && u.age < 0.45) {
        // Splashes jump up from the place where the jet comes down.
        const a = chance(u.n) * 6.28;
        const far = 1.1 * u.age * (0.4 + chance(u.n + 0.2));
        const y = 1.9 * u.age * (0.5 + chance(u.n + 0.6)) - 4.9 * u.age * u.age;
        if (y > 0) mist.put(m++, u.x + far * Math.cos(a), 0.02 + y, far * Math.sin(a), 0.055, 0.8 * seen);
      }
    }
    while (m < mist.count) mist.put(m++, 0, 0, 0, 0, 0);
    while (c < steam.count) steam.put(c++, 0, 0, 0, 0, 0);
    mist.done();
    steam.done();
  };

  const arrange = (): void => {
    const { bare, water: much } = engine;
    const angle = angleOf(engine.aim);
    const h = level(much) - TANK.floor;
    bulk.visible = h > 0.002;
    bulk.scale.y = Math.max(h, 0.001);
    bulk.position.y = TANK.floor;
    pour.visible = engine.filling && phases.apart < 0.3;
    pour.scale.y = Math.max(0.01, TANK.roof - 0.06 - TANK.floor - h);
    pour.position.y = TANK.floor + h + pour.scale.y / 2;
    kit.put(wheel, PX, PY, 0, engine.turn);
    kit.put(shaft, 0.06, 1.16, 0.58);
    shaft.rotation.x = engine.turn;
    if (laid !== angle) {
      laid = angle;
      rise.lay(riser(angle));
    }
    kit.put(gun, PIVOT[0], PIVOT[1], 0, Math.PI - angle);
    // Taken off, the nozzle lies on the roof.
    const [ex, ey] = muzzle(angle, 1);
    const lift = Math.sin(Math.PI * bare) * 0.35;
    const lie = smooth(0, 1, bare);
    for (const g of [nozzle, nozzleNear]) kit.put(g, mix(ex, -1.55, lie), mix(ey, TOP + 0.083, lie) + lift, mix(0, 0.34, lie), mix(Math.PI - angle, Math.PI, lie));
    core.visible = bare < 0.02;
    pumped.value = 0.35 + 0.65 * engine.rpm;
    for (const h of [suction, rise]) h.press.value = 0.35 + 0.65 * engine.rpm;
    supply.press.value = fill.press.value = engine.filling ? 1 : 0.3;
    signal.emissiveIntensity = on && engine.rpm > 0 ? 0.3 + 2.2 * Math.max(0, Math.sin(clock * 9)) ** 3 : 0.15;
    for (const [i, b] of bubbles.entries()) {
      const live = Math.min(1, engine.rpm * 3) * (phases.apart > 0.05 ? 0 : 1);
      if (b.f < 1) {
        const [x, y] = turned(engine.turn + (b.slot / WHEEL.blades) * 2 * Math.PI + blade(b.f), radius(b.f));
        dots.put(i, x, y, 0.01, 0.028, live * smooth(0, 0.15, b.f));
      } else {
        const [r, a] = round(b.a, Math.min(1, (b.f - 1) * 1.15));
        const [x, y] = turned(a, r);
        const out = clamp((b.f - 1.87) / 0.13);
        dots.put(i, x + (chance(i + 7) - 0.5) * 0.07 * smooth(1, 1.5, b.f), y + out * VOLUTE.top, 0.01, 0.028, live);
      }
    }
    dots.done();
    const f = engine.heat;
    shine.set(0.75 * f * (1 + 0.07 * Math.sin(clock * 11) + 0.05 * Math.sin(clock * 17)));
    wood.emissiveIntensity = 0.28 * f;
    wood.color.setHSL(0.07, mix(0.12, 0.45, f), mix(0.09, 0.2, f));
    for (let i = 0; i < flames.count; i++) {
      const life = (clock * (0.75 + 0.6 * chance(i)) + chance(i + 60)) % 1;
      const a = chance(i + 20) * 6.28;
      const far = 0.33 * Math.sqrt(chance(i + 40)) * (1 - 0.75 * life);
      const tall = (0.65 + 0.75 * chance(i + 5)) * mix(0.4, 1, f);
      flames.put(i, far * Math.cos(a) + 0.05 * Math.sin(clock * 5 + i), 0.24 + life * tall, far * Math.sin(a), 0.42 * (1 - life * 0.68) * mix(0.4, 1, f), smooth(0, 0.25, f) * 0.6 * Math.sin(Math.PI * Math.min(1, life * 1.12 + 0.05)));
    }
    flames.done();
    layJet(engine.jet);
    kit.setPhases(phases);
  };

  const tidy = (dt: number): void => {
    for (const u of puffs) u.age += dt;
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > (puffs[i].hot ? 1.8 : 0.5)) puffs.splice(i, 1);
    for (const s of engine.splash) {
      made++;
      if (s.hot ? made % 3 === 0 : true) puffs.push({ x: s.x, age: 0, n: made % 997, hot: s.hot });
      if (!s.hot) puffs.push({ x: s.x, age: 0, n: (made + 0.5) % 997, hot: false });
    }
    if (puffs.length > 140) puffs.splice(0, puffs.length - 140);
  };
  const run = (dt: number, much: number): void => {
    suction.flow(much * 1.0);
    rise.flow(much);
    rushing.value += (much / 0.03) % 100;
    if (engine.rpm > 0) swirl(dt * Math.min(1, engine.rpm * 1.2), engine.turn);
  };

  /** A jet that has been flying for a while, one bit of it exactly `age` old. */
  const steady = (age: number): Drop[] => {
    const one = shot(HIT.angle, HIT.rpm, 0);
    const whole = airtime(one.from[1], one.v[1], FIRE.y);
    const first = age % TICK;
    const jet: Drop[] = [];
    for (let a = first; a <= whole; a += TICK) jet.push({ ...one, age: a, much: flow(HIT.rpm, 0) * TICK, n: Math.round((clock - a) / TICK) });
    return jet.reverse();
  };

  // --- the ride: a drop from the tank into the fire -----------------------------------------------------------------------------------------------------------------
  const PATH = { tank: 0.12, eye: 0.27, rim: 0.42, out: 0.54, barrel: 0.66, tip: 0.72, fire: 0.95 };
  const SPIN = 2 * Math.PI * 7.2;
  const rideTurn = (t: number): number => -SPIN * t;
  const slot = 1.45 + SPIN * PATH.rim - blade(1); // leaves the wheel at the top
  const seat = Math.round(((slot / (2 * Math.PI)) * WHEEL.blades) - 0.5) + 0.5;
  const inSlot = (seat / WHEEL.blades) * 2 * Math.PI;
  const leaves = rideTurn(PATH.rim) + inSlot + blade(1);
  const course = new CatmullRomCurve3(SUCTION.map((c) => new Vector3(...c)), false, 'centripetal');
  const upward = new CatmullRomCurve3(riser(HIT.angle).map((c) => new Vector3(...c)), false, 'centripetal');
  const flight = shot(HIT.angle, HIT.rpm, 0);
  const whole = airtime(flight.from[1], flight.v[1], FIRE.y);
  const [bx, by] = muzzle(HIT.angle, 1);
  const path = new Track()
    .run(PATH.tank, (t, v) => v.set(mix(0.95, SUCTION[0][0], t), mix(2.05, SUCTION[0][1], smooth(0, 1, t)), mix(-0.02, 0, t)))
    .run(PATH.eye, (t, v) => course.getPoint(t, v))
    .run(PATH.rim, (t, v) => {
      const [x, y] = turned(rideTurn(mix(PATH.eye, PATH.rim, t)) + inSlot + blade(t), mix(0, 1, smooth(0, 0.12, t)) * radius(t));
      return v.set(x, y, mix(0.12, 0, smooth(0, 0.2, t)));
    })
    .run(PATH.out, (t, v) => {
      const [r, a] = round(leaves, Math.min(1, t / 0.8));
      const [x, y] = turned(a, r);
      return v.set(x, y + VOLUTE.top * clamp((t - 0.8) / 0.2), mix(0, 0.07, smooth(0.8, 1, t)));
    })
    .run(PATH.barrel, (t, v) => upward.getPoint(t, v))
    .run(PATH.tip, line([bx, by, 0], [flight.from[0], flight.from[1], 0]))
    .run(PATH.fire, (t, v) => {
      const [x, y] = flying({ ...flight, age: whole * t });
      return v.set(x, y, 0);
    })
    .run(1, (t, v) => v.set(FIRE.x + 0.06 * t, FIRE.y + 1.1 * smooth(0, 1, t), -0.02));

  const step = (dt: number): boolean => {
    clock += dt;
    if (riding !== null) {
      engine.splash = clock % 0.05 < dt ? [{ x: FIRE.x + 0.1, much: 0, hot: true }] : [];
      tidy(dt);
      run(dt, flow(HIT.rpm, 0) * dt * 0.35);
      ride(riding);
      return true;
    }
    idle += dt;
    if (calm(engine, gas, aim, off) && !puffs.length && !(on && idle < 12)) return false;
    const before = engine;
    engine = advance(engine, dt, gas, aim, off);
    tidy(dt);
    run(dt, Math.max(0, flow(engine.rpm, engine.bare) * dt * (engine.water > 0.01 ? 1 : 0)));
    if (before.filling) for (const h of [supply, fill]) h.flow(dt * 0.004);
    arrange();
    return true;
  };

  const ride = (t: number): void => {
    engine = {
      ...parked(),
      rpm: HIT.rpm,
      turn: rideTurn(t),
      jet: steady(t < PATH.tip ? 0 : t < PATH.fire ? whole * ((t - PATH.tip) / (PATH.fire - PATH.tip)) : clock % TICK),
      heat: 1 - 0.55 * smooth(PATH.fire - 0.03, 1, t),
    };
    arrange();
  };

  arrange();
  return {
    root,
    home: { direction: [-1.2, 2.3, -8], target: [-1.35, 1.72, 0], size: [9.4, 4.1], apartZoom: 0.4, apartShift: [0.2, 0.9, 0] },
    footprint: [3.4, 1.1],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      idle = 0;
      if (now) gas = Math.max(gas, HIT.rpm);
      else gas = 0;
    },
    input(control, value) {
      idle = 0;
      if (control === 'gas') gas = clamp(value);
      if (control === 'zielen') aim = clamp(value);
      if (control === 'fuellen' && value > 0.5 && engine.water < FULL) engine = { ...engine, filling: true };
    },
    value: (control) => (control === 'gas' ? gas : control === 'zielen' ? aim : 0),
    step,
    setExperiment(now) {
      idle = 0;
      off = now;
      if (now) gas = 1;
    },
    pathAt: (t, v: Vector3) => path.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        engine = parked();
        puffs.length = 0;
        gas = on ? HIT.rpm : 0;
        aim = START_AIM;
        arrange();
        return;
      }
      riding = t;
      off = false;
      ride(t);
    },
  };
}
