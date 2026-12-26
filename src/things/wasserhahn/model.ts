import { CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, Path, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3, type Group, type MeshPhysicalMaterial } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { ARM, BORE, COLD, DISC, GLASS, HEIGHT, HOLLOW, NOZZLE, OUTLET, PORT, RIDE, SHIFT, SLOW, SPOUT, SPOUTWAY, SWING, TUBE, Tap, WARM, levelOf, rideLift, streamRadius } from './motion';

const SCALE = 0.15;
/** Top of the basin above the floor. */
const H = 13.5;
const UP = new Vector3(0, 1, 0);
/** Middle of the bowl, and how it is made. */
const BOWL = { x: 14.8, r: 8.6 };
const BODY = 2.95;
const POCKET = 2.5;
/** The spout opens into the chamber between these heights. */
const [SPOUT_LOW, SPOUT_HIGH] = [HEIGHT.spout - BORE.spout, HEIGHT.spout + BORE.spout];

/** A mixer tap on a washbasin, with a glass below it. Centimetres. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut } = palette;
  root.scale.setScalar(SCALE);
  const chrome = palette.shell('#F1F5F6', 0.16, 0.78, { side: DoubleSide });
  const shine = palette.solid('#EDF1F2', 0.12, 0.9);
  const cap = palette.early(palette.shell('#F1F5F6', 0.16, 0.78));
  const ceramic = palette.shell('#F6F5F0', 0.22, 0, { clearcoat: 1, side: DoubleSide });
  const plastic = palette.shell('#5F7F8C', 0.45, 0, { side: DoubleSide });
  const seat = palette.solid('#5F7F8C', 0.45);
  const disc = palette.solid('#FBF7EC', 0.24, 0, { clearcoat: 0.8 });
  const upper = palette.early(palette.shell('#E9D9B8', 0.24, 0, { clearcoat: 0.8 }));
  const tubes = [palette.early(palette.shell('#8FA9B2', 0.35, 0.5)), palette.early(palette.shell('#C98F62', 0.35, 0.5))];
  const braid = palette.solid('#A9B2B4', 0.5, 0.7);
  const rubber = palette.solid('#2B3133', 0.8);
  const tile = palette.shell('#8FB6B2', 0.3, 0, { clearcoat: 0.8 });
  const grout = palette.shell('#E3E2DB', 0.95);
  const wood = palette.solid('#B98A55', 0.6);
  const white = palette.solid('#F2F1EC', 0.45);
  const water = (opacity: number): MeshPhysicalMaterial => palette.solid('#6FB3B8', 0.08, 0, { transparent: true, opacity, depthWrite: false, clearcoat: 1, emissiveIntensity: 0.16 });
  const [coldWater, warmWater] = [water(0.75), water(0.75)];
  const [mixed, hollowWater, spoutWater, stream, glassWater, film] = [water(0.34), water(0.8), water(0.5), water(0.58), water(0.55), water(0.42)];
  const piece = kit.piece.bind(kit);
  const moving = (mesh: Mesh, order = 0): Mesh => {
    mesh.userData.moves = true;
    mesh.renderOrder = order;
    return mesh;
  };
  /** Water throws no shadow and lies behind the glass in front of it. */
  const wet = (mesh: Mesh, order: number): Mesh => {
    mesh.castShadow = mesh.receiveShadow = false;
    return moving(mesh, order);
  };
  /** Flat part with an outline seen from above, x and z, from height `y` upwards. */
  const slab = (outline: Shape, y: number, high: number, material: MeshPhysicalMaterial, parent: Group, bevel = 0.04): Mesh => {
    const g = new ExtrudeGeometry(outline, { depth: high - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 44 });
    g.rotateX(Math.PI / 2);
    g.translate(0, y + high - bevel, 0);
    return kit.add(g, material, parent);
  };

  // --- wall, basin, drain ---------------------------------------------------------------------------------------------------------------------------------------------
  const [wall, wallNear] = [piece('waschbecken', [-8, 0, 6]), piece('waschbecken', [-8, 0, -10])];
  for (const [g, side] of [[wall, 1], [wallNear, -1]] as const) {
    kit.box([1.2, 25, 10.4], grout, g, [-6.4, 25 / 2 - H, side * 5.2], 0.05);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) kit.box([0.36, 4.7, 4.9], tile, g, [-5.75, 2.55 + 5 * i - H, side * (2.65 + 5.15 * j)], 0.12);
  }
  kit.face(shape([[-7, -H], [-5.8, -H], [-5.8, 25 - H], [-7, 25 - H]]), cut, wall, -0.01);
  const [deck, deckNear] = [piece('waschbecken', [6, -3, 6]), piece('waschbecken', [6, -3, -14])];
  const edge = (side: number): Shape => {
    const s = new Shape();
    const [x0, x1, z] = [-5.5, BOWL.x + BOWL.r + 1.5, side * 10.4];
    s.moveTo(x0, 0);
    s.lineTo(x0, z);
    s.lineTo(x1 - 6, z);
    s.quadraticCurveTo(x1, z, x1, z - side * 6);
    s.lineTo(x1, 0);
    s.lineTo(BOWL.x + BOWL.r, 0);
    for (let i = 1; i < 40; i++) s.lineTo(BOWL.x + BOWL.r * Math.cos((i / 40) * Math.PI), side * BOWL.r * Math.sin((i / 40) * Math.PI));
    s.lineTo(BOWL.x - BOWL.r, 0);
    s.lineTo(1.75, 0);
    for (let i = 1; i < 12; i++) s.lineTo(1.75 * Math.cos((i / 12) * Math.PI), side * 1.75 * Math.sin((i / 12) * Math.PI));
    s.lineTo(-1.75, 0);
    return s;
  };
  slab(edge(1), -1.3, 1.3, ceramic, deck, 0.12);
  slab(edge(-1), -1.3, 1.3, ceramic, deckNear, 0.12);
  for (const [a, b] of [[-5.5, -1.75], [1.75, BOWL.x - BOWL.r], [BOWL.x + BOWL.r, BOWL.x + BOWL.r + 1.5]]) kit.face(shape([[a, -1.3], [b, -1.3], [b, 0], [a, 0]]), cut, deck, -0.14);
  const round = (r0: number, r1: number, y0: number, y1: number, c: number): P2[] => {
    // From the rim down the side, round the corner and along the floor to the drain.
    const corner = Array.from({ length: 9 }, (_, i): P2 => [y1 + c - c * Math.sin((i / 8) * (Math.PI / 2)), r1 - c + c * Math.cos((i / 8) * (Math.PI / 2))]);
    return [[y0, r1], ...corner, [y1 - 0.12, r0]];
  };
  const [bowl, bowlNear] = [piece('waschbecken', [6, -3, 6]), piece('waschbecken', [6, -3, -14])];
  kit.halves([...round(1.4, BOWL.r, -1.25, GLASS.floor - 0.55, 3), ...round(1.4, BOWL.r + 1, -1.25, GLASS.floor - 1.6, 4).reverse()], ceramic, bowl, bowlNear, cut, 48, 'y');
  const drain = piece('abfluss', [6, -4.5, 0]);
  kit.turned('y', [[-0.05, 1.38], [0.1, 1.6], [0.16, 1.5], [0.05, 1.1], [-0.3, 0.95], [-0.3, 0]], shine, drain, [0, GLASS.floor - 0.62, 0], 36);
  for (const t of [0, Math.PI / 2]) kit.box([1.9, 0.12, 0.2], steelDark, drain, [0, GLASS.floor - 0.62, 0], 0.03, [0, t, 0]);
  const low = GLASS.floor - 1.6;
  kit.turned('y', [[low - 1.4, 1.3], [low - 1.4, 1.75], [low, 1.75], [low, 1.3]], shine, drain, [0, 0, 0], 32);
  kit.bar('y', 1.25, 3, white, drain, [0, low - 1.6, 0], 28);
  const floor = piece('waschbecken', [6, -4.5, 0]);
  kit.box([31.5, 0.8, 21], wood, floor, [9.4, 0.4 - H, 0], 0.15);

  // --- supply: two hoses from the wall ----------------------------------------------------------------------------------------------------------------------------------------
  const hoseLine = (side: number): P3[] => [[-5.5, -8.6, side * 2.6], [-3.6, -8.6, side * 2.6], [-1.2, -8.4, side * 2.3], [0.5, -6.6, side * 1.1], [TUBE[0], -4.2, side * TUBE[1]], [TUBE[0], -2.6, side * TUBE[1]]];
  const lines = [-1, 1].map((side) => new CatmullRomCurve3(hoseLine(side).map((p) => new Vector3(...p))));
  const hoses = [-1, 1].map((side, i) => {
    const g = piece(side < 0 ? 'kalt' : 'warm', [-2, -4, side * 3]);
    const at = lines[i].getSpacedPoints(26).map((p): P3 => [p.x, p.y, p.z]);
    for (let k = 3; k < at.length - 1; k++) {
      kit.rod(at[k], at[k + 1], 0.46, braid, g, 14);
      kit.add(new TorusGeometry(0.44, 0.07, 6, 16), steel, g, at[k]).quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...at[k + 1]).sub(new Vector3(...at[k])).normalize());
    }
    // Stop valve at the wall, its knob shows which water it is.
    kit.bar('x', 0.62, 2.0, shine, g, [-4.6, -8.6, side * 2.6], 24);
    kit.bar('x', 1.15, 0.25, shine, g, [-5.45, -8.6, side * 2.6], 32);
    kit.bar('y', 0.42, 1.2, shine, g, [-4.6, -9.3, side * 2.6], 20);
    kit.bar('y', 0.85, 0.75, side < 0 ? palette.solid('#2F7F9C', 0.5) : palette.solid('#E07A2A', 0.5), g, [-4.6, -10.1, side * 2.6], 10);
    kit.bar('y', 0.6, 1.1, shine, g, [TUBE[0], -2.6, side * TUBE[1]], 6);
    // The tube inside the body of the tap.
    const [r, high] = [BORE.tube, HEIGHT.seat + 2.1];
    kit.add(new CylinderGeometry(r + 0.09, r + 0.09, high, 24, 1, true), tubes[i], g, [TUBE[0], high / 2 - 2.1, side * TUBE[1]]);
    kit.add(new TorusGeometry(r + 0.1, 0.1, 10, 24), rubber, g, [TUBE[0], HEIGHT.seat - 0.05, side * TUBE[1]], [Math.PI / 2, 0, 0]);
    return g;
  });
  const columns = [coldWater, warmWater].map((material, i) => wet(kit.bar('y', BORE.tube, HEIGHT.base + 2.1, material, hoses[i], [TUBE[0], (HEIGHT.base - 2.1) / 2, (i ? 1 : -1) * TUBE[1]], 20), 2));

  // --- body and spout ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [body, bodyNear] = [piece('koerper'), piece('koerper', [0, 0, -13])];
  const [hole0, hole1] = [4.1, 6.7];
  const gap = 0.5;
  /** Skin of the body between two heights; `open` leaves out the strip where the spout begins. */
  const skin = (line: P2[], open: boolean): void => {
    const [a, b] = [open ? gap : 0, Math.PI - (open ? gap : 0)];
    kit.turned('y', line, chrome, body, [0, 0, 0], 40, -Math.PI / 2, b);
    kit.turned('y', line, chrome, bodyNear, [0, 0, 0], 40, Math.PI / 2 + a, b);
  };
  skin([[0, 0], [0, BODY - 0.1], [0.1, BODY], [hole0, BODY]], false);
  skin([[hole0, BODY], [hole1, BODY]], true);
  skin([[hole1, BODY], [9.85, BODY], [10, BODY - 0.12], [10, POCKET], [HEIGHT.seat, POCKET], [HEIGHT.seat, BORE.chamber], [hole1, BORE.chamber]], false);
  skin([[hole1, BORE.chamber], [hole0, BORE.chamber]], true);
  skin([[hole0, BORE.chamber], [HEIGHT.chamber, BORE.chamber], [HEIGHT.chamber, 0]], false);
  const inner = BORE.chamber;
  kit.face(shape([[-BODY, 0.05], [BODY, 0.05], [BODY, SPOUT_LOW], [inner, SPOUT_LOW], [inner, HEIGHT.chamber], [-inner, HEIGHT.chamber], [-inner, HEIGHT.seat], [-POCKET, HEIGHT.seat], [-POCKET, 10], [-BODY, 10]]), cut, body);
  kit.face(shape([[inner, SPOUT_HIGH], [BODY, SPOUT_HIGH], [BODY, 10], [POCKET, 10], [POCKET, HEIGHT.seat], [inner, HEIGHT.seat]]), cut, body);
  const way = new CatmullRomCurve3(SPOUTWAY.map(([x, y]) => new Vector3(x, y, 0)));
  const bends = way.getSpacedPoints(44).map((p, i) => ({ p, t: way.getTangentAt(i / 44) }));
  const [nozzle, nozzleNear] = [piece('strahlregler', [3, -4.5, 0]), piece('strahlregler', [3, -4.5, -6])];
  const [spout, spoutNear] = [body, bodyNear];
  /** Tube along the spout; `half` 1 is the far side, -1 the near side, 0 all round. */
  const sweep = (radius: (u: number) => number, half: number, out: boolean, material: MeshPhysicalMaterial, parent: Group): Mesh => {
    const n = half ? 14 : 28;
    const rows = bends.map(({ p, t }, i): P3[] =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (half < 0 ? Math.PI : 0) + (j / n) * Math.PI * (half ? 1 : 2);
        const r = radius(i / 44);
        // Across the way of the water: up in the picture, and away from the viewer.
        return [p.x - t.y * Math.cos(a) * r, p.y + t.x * Math.cos(a) * r, Math.sin(a) * r];
      }),
    );
    return kit.loft(rows, material, parent, !out);
  };
  const outer = (u: number): number => mix(1.3, 1.2, u);
  for (const [half, parent] of [[1, spout], [-1, spoutNear]] as const) {
    sweep(outer, half, true, chrome, parent);
    sweep(() => BORE.spout, half, false, chrome, parent);
  }
  for (const side of [-1, 1]) {
    const line = (r: (u: number) => number): P2[] => bends.map(({ p, t }, i) => [p.x - t.y * side * r(i / 44), p.y + t.x * side * r(i / 44)]);
    kit.face(new Shape([...line(outer), ...line(() => BORE.spout).reverse()].map(([x, y]) => new Vector2(x, y))), cut, spout, -0.005);
  }
  // Sieve at the end: a plate with holes, a net, and slots where air comes in.
  const end = SPOUT.y;
  kit.halves([[end, NOZZLE + 0.05], [end, 1.15], [end + 0.12, 1.24], [end + 1.0, 1.24], [end + 1.1, 1.15], [end + 1.1, 0.95], [end + 0.35, 0.95]], chrome, nozzle, nozzleNear, cut, 32, 'y');
  const holes = Array.from({ length: 7 }, (_, i): P2 => (i ? [Math.cos((i / 6) * 2 * Math.PI) * 0.55, Math.sin((i / 6) * 2 * Math.PI) * 0.55] : [0, 0]));
  const plate = new Shape().absarc(0, 0, 0.94, 0, Math.PI * 2);
  for (const [x, z] of holes) plate.holes.push(new Path().absarc(x, z, 0.14, 0, Math.PI * 2, true));
  slab(plate, end + 0.72, 0.16, steelDark, nozzle, 0).position.x = 0;
  for (let i = -4; i <= 4; i++) {
    const w = 2 * Math.sqrt(0.93 ** 2 - (i * 0.2) ** 2);
    kit.box([w, 0.05, 0.05], steel, nozzle, [0, end + 0.3, i * 0.2], 0);
    kit.box([0.05, 0.05, w], steel, nozzle, [i * 0.2, end + 0.25, 0], 0);
  }

  // --- cartridge: seat, two discs, housing ------------------------------------------------------------------------------------------------------------------------------------------
  const ring = (side: number, grow = 0): Path => {
    const p = new Path();
    const [a, b] = [PORT.from - grow * 0.8, PORT.to + grow * 0.8];
    if (side > 0) {
      p.absarc(0, 0, PORT.outer + grow, a, b, false);
      p.absarc(0, 0, PORT.inner - grow, b, a, true);
    } else {
      p.absarc(0, 0, PORT.outer + grow, -b, -a, false);
      p.absarc(0, 0, PORT.inner - grow, -a, -b, true);
    }
    p.closePath();
    return p;
  };
  const drilled = (r: number): Shape => {
    const s = new Shape().absarc(0, 0, r, 0, Math.PI * 2);
    s.holes.push(ring(1), ring(-1), new Path().absarc(0, 0, OUTLET, 0, Math.PI * 2, true));
    return s;
  };
  const base = piece('kartusche', [0, 4.4, 0]);
  slab(drilled(POCKET - 0.06), HEIGHT.seat, HEIGHT.base - HEIGHT.seat, seat, base, 0.03);
  kit.add(new TorusGeometry(OUTLET + 0.14, 0.09, 10, 28), rubber, base, [0, HEIGHT.seat, 0], [Math.PI / 2, 0, 0]);
  const fixed = piece('untere_scheibe', [0, 5.7, 0]);
  slab(drilled(DISC.fixed), HEIGHT.base, HEIGHT.fixed - HEIGHT.base, disc, fixed, 0.025);
  // The water that waits in the openings.
  const waiting = [-1, 1].map((side, i) => wet(slab(new Shape(ring(side).getPoints(20)), HEIGHT.base, HEIGHT.fixed - HEIGHT.base - 0.02, i ? warmWater : coldWater, fixed, 0), 3));

  const top = piece('obere_scheibe', [0, 7.4, 0]);
  const pocket = (p: Path): Path => {
    p.absarc(0, 0, HOLLOW.r, -Math.PI / 2, Math.PI / 2, false);
    p.absarc(-HOLLOW.back, 0, HOLLOW.r, Math.PI / 2, (3 * Math.PI) / 2, false);
    p.closePath();
    return p;
  };
  const under = new Shape().absarc(0, 0, DISC.moving, 0, Math.PI * 2);
  under.holes.push(new Path(pocket(new Path()).getPoints(20).reverse()));
  slab(under, 0, HEIGHT.hollow - HEIGHT.fixed, upper, top, 0);
  slab(new Shape().absarc(0, 0, DISC.moving, 0, Math.PI * 2), HEIGHT.hollow - HEIGHT.fixed, HEIGHT.moving - HEIGHT.hollow, upper, top, 0);
  const pool = wet(slab(new Shape(pocket(new Path()).getPoints(20)), 0.02, HEIGHT.hollow - HEIGHT.fixed - 0.04, hollowWater, top, 0), 4);
  // The driver: the ball of the lever sits in it.
  const driver = piece('obere_scheibe', [0, 8.3, 0]);
  const [d0, d1] = [HEIGHT.moving - HEIGHT.fixed, HEIGHT.moving - HEIGHT.fixed + 0.55];
  kit.turned('y', [[d0, 0], [d0, 0.95], [d1 - 0.05, 0.95], [d1, 0.9], [d1, 0.34], [d0 + 0.08, 0.34], [d0 + 0.08, 0]], seat, driver, [0, 0, 0], 32);

  const [housing, housingNear] = [piece('kartusche', [0, 9.8, 0]), piece('kartusche', [-6, 9.8, -3])];
  kit.halves([[HEIGHT.base, POCKET - 0.22], [HEIGHT.base, POCKET - 0.04], [10.15, POCKET - 0.04], [10.15, 1.0], [9.95, 1.0], [9.95, POCKET - 0.22]], plastic, housing, housingNear, cut, 40, 'y');
  const [nut, nutNear] = [piece('koerper', [0, 11.8, 0]), piece('koerper', [-6, 11.8, -3])];
  const arc = (r: number, from: number, to: number, n = 10): P2[] => Array.from({ length: n + 1 }, (_, i) => {
    const e = mix(from, to, i / n);
    return [HEIGHT.pivot + Math.sin(e) * r, Math.cos(e) * r];
  });
  kit.halves([...arc(2.82, -0.27, 0.75), ...arc(2.62, 0.75, -0.27)], chrome, nut, nutNear, cut, 40, 'y');

  // --- lever ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const lever = piece('hebel', [0, 14.2, 0]);
  kit.turned('y', [...arc(2.98, 0.2, Math.PI / 2, 16)].map(([y, r]): P2 => [y - HEIGHT.pivot, r]), cap, lever, [0, 0, 0], 48);
  kit.plate(shape([[2.2, 0.75, 0.2], [10.2, 2.15, 0.3], [10.3, 2.75, 0.3], [6, 2.35, 2], [1.7, 2.35, 0.3]]), 1.7, shine, lever, 0, 0.16);
  kit.bar('y', 0.26, 0.9 + ARM, steel, lever, [0, (0.9 - ARM) / 2 + 0.05, 0], 18, 0.34);
  kit.bar('y', 0.5, 1.9, steelDark, lever, [0, 1.75, 0], 6);
  kit.ball(0.32, steel, lever, [0, -ARM, 0]);
  const pin = piece('hebel', [0, 14.2, 0]);
  kit.bar('z', 0.17, 2.9, steelDark, pin, [0, 0, 0], 16);
  for (const s of [-1, 1]) kit.box([0.7, 1.0, 0.3], seat, pin, [0, -0.35, s * 1.05], 0.08);

  // --- glass and what falls into it ------------------------------------------------------------------------------------------------------------------------------------------------------
  const cup = piece('glas', [9, 0, 0]);
  const clear = palette.solid('#DDEBEC', 0.04, 0, { transparent: true, opacity: 0.24, depthWrite: false, side: DoubleSide, clearcoat: 1 });
  const g0 = GLASS.floor;
  const tumbler = kit.turned('y', [[g0 - 0.5, 0], [g0 - 0.5, 2.15], [g0 - 0.35, 2.32], [g0 + GLASS.high, 2.45], [g0 + GLASS.high + 0.08, 2.36], [g0 + GLASS.high, GLASS.r + 0.03], [g0, GLASS.r - 0.02], [g0, 0]], clear, cup, [0, 0, 0], 48);
  wet(tumbler, 8);
  kit.add(new TorusGeometry(2.37, 0.075, 10, 56), palette.solid('#F4FAFA', 0.1, 0, { transparent: true, opacity: 0.75, clearcoat: 1 }), cup, [0, g0 + GLASS.high + 0.03, 0], [Math.PI / 2, 0, 0]);
  const inCup = wet(kit.add(new CylinderGeometry(GLASS.r - 0.05, GLASS.r - 0.05, 1, 40), glassWater, cup), 5);
  const over = wet(kit.add(new LatheGeometry([[2.4, -GLASS.high], [2.42, -0.5], [2.5, 0]].map(([r, y]) => new Vector2(r, y)), 40), film, cup, [0, g0 + GLASS.high + 0.1, 0]), 9);
  const puddle = piece('abfluss', [6, -4.5, 0]);
  // In two halves: the near one goes when the basin is cut open.
  const pond = [-Math.PI / 2, Math.PI / 2].map((from) => wet(kit.add(new CylinderGeometry(1, 1, 0.05, 28, 1, false, from, Math.PI), film, puddle), 4));
  const fall = piece('strahl', [9, 0, 0]);
  const RINGS = 26;
  const jetShape = new CylinderGeometry(1, 1, 1, 24, RINGS, true);
  const jet = wet(kit.add(jetShape, stream, fall), 6);
  jet.frustumCulled = false;
  const bead = wet(kit.add(new SphereGeometry(1, 20, 14), stream, fall), 6);
  const second = wet(kit.add(new SphereGeometry(1, 20, 14), stream, fall), 6);
  const grain = piece('sandkorn', [0, 6.6, 0]);
  const sand = moving(kit.add(new SphereGeometry(0.16, 8, 6), palette.solid('#8A5B22', 0.9), grain));

  // --- water inside ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const inside = piece('koerper');
  wet(kit.turned('y', [[HEIGHT.chamber + 0.02, 0], [HEIGHT.chamber + 0.02, BORE.chamber - 0.03], [HEIGHT.seat - 0.02, BORE.chamber - 0.03], [HEIGHT.seat - 0.02, 0]], mixed, inside, [0, 0, 0], 36), 3);
  wet(sweep(() => BORE.spout - 0.03, 0, true, spoutWater, inside), 3);
  wet(kit.bar('y', OUTLET - 0.02, HEIGHT.fixed - HEIGHT.seat, spoutWater, inside, [0, (HEIGHT.fixed + HEIGHT.seat) / 2, 0], 24), 3);

  for (const g of [wallNear, deckNear, bowlNear, bodyNear, nozzleNear, housingNear, nutNear]) kit.lid(g, [0, 0, -9]);
  kit.bake();

  // Small bubbles swim along and show how fast it goes.
  const BUBBLES = { inlet: 14, mixed: 34 };
  const bubbles = new InstancedMesh(new SphereGeometry(0.1, 8, 6), palette.solid('#FFFFFF', 0.2, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.35 }), BUBBLES.inlet * 2 + BUBBLES.mixed);
  bubbles.userData.moves = true;
  bubbles.castShadow = bubbles.receiveShadow = false;
  bubbles.raycast = () => {};
  bubbles.frustumCulled = false;
  const swim = piece(null);
  swim.add(bubbles);

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let tap = new Tap();
  let mine = tap;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let drawn = '';
  const [m, q, p, size, dir] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3()];
  const tints = ['#2F8DB4', '#D6E3E4', '#F08A24'].map((c) => new Color(c));
  const tint = (material: MeshPhysicalMaterial, degrees: number): void => {
    // Cold is blue, warm is orange, and what is both looks like plain water.
    const t = clamp((degrees - COLD) / (WARM - COLD)) * 2;
    material.color.copy(tints[Math.min(1, Math.floor(t))]).lerp(tints[t < 1 ? 1 : 2], t < 1 ? t : t - 1);
    material.emissive.copy(material.color);
  };
  tint(coldWater, COLD);
  tint(warmWater, WARM);

  /** Way through the inside for one drop: up its tube, over the edge, down the middle. `u` 0 to 1. */
  const inletWay = (side: number, u: number, target: Vector3): Vector3 => {
    const [c, s] = [Math.cos(tap.swing * SWING), Math.sin(tap.swing * SWING)];
    const reach = tap.lift * SHIFT;
    // Through the part of its opening that is free.
    const [ax, az] = [mix(TUBE[0], c * reach * 1.45, 0.55), mix(side * TUBE[1], s * reach * 1.45, 0.55)];
    const high = (HEIGHT.fixed + HEIGHT.hollow) / 2;
    if (u < 0.72) return target.set(TUBE[0], mix(-2.1, HEIGHT.base, u / 0.72), side * TUBE[1]);
    if (u < 0.86) return target.set(mix(TUBE[0], ax, (u - 0.72) / 0.14), mix(HEIGHT.base, high, (u - 0.72) / 0.14), mix(side * TUBE[1], az, (u - 0.72) / 0.14));
    return target.set(mix(ax, 0, (u - 0.86) / 0.14), high, mix(az, 0, (u - 0.86) / 0.14));
  };
  /** Down the middle, through the chamber, along the spout to the sieve. `lane` spreads the drops. */
  const outletWay = (u: number, lane: P2, target: Vector3): Vector3 => {
    const [a, b] = [0.12, 0.34];
    if (u < a) return target.set(lane[0] * 0.25, mix((HEIGHT.fixed + HEIGHT.hollow) / 2, HEIGHT.seat, u / a), lane[1] * 0.25);
    if (u < b) {
      const t = (u - a) / (b - a);
      // Around the two tubes, not through them.
      const around = Math.sin(Math.PI * t) * 1.35 * (lane[1] < 0 ? -1 : 1);
      return target.set(mix(0, 2, t * t), mix(HEIGHT.seat, 5.4 + lane[0] * 0.5, smooth(0, 1, t)), around + lane[1] * 0.5 * t);
    }
    const t = (u - b) / (1 - b);
    way.getPointAt(clamp(t), target);
    way.getTangentAt(clamp(t), dir);
    return target.set(target.x - dir.y * lane[0] * 0.6, target.y + dir.x * lane[0] * 0.6, lane[1] * 0.6);
  };
  const LENGTH = { inlet: 13, mixed: 21 };

  function float(): void {
    const show = smooth(0.1, 0.5, phases.cut) * (1 - smooth(0, 0.15, phases.apart));
    bubbles.visible = show > 0.01;
    if (!bubbles.visible) return;
    let n = 0;
    const put = (alpha: number): void => {
      m.compose(p, q.identity(), size.setScalar(show * alpha + 1e-4));
      bubbles.setMatrixAt(n++, m);
    };
    const tube = Math.PI * BORE.tube ** 2 * SLOW * LENGTH.inlet;
    [tap.gone.cold, tap.gone.warm].forEach((gone, k) => {
      for (let i = 0; i < BUBBLES.inlet; i++) {
        const u = (gone / tube + (i + 0.37 * ((i * 7) % 5)) / BUBBLES.inlet) % 1;
        inletWay(k ? 1 : -1, u, p);
        const wobble = u < 0.7 ? 0.2 : 0.06;
        p.x += Math.cos(i * 2.4) * wobble;
        p.z += Math.sin(i * 2.4) * wobble;
        const flows = k ? tap.flow.warm : tap.flow.cold;
        put(u > 0.72 && !flows ? 0 : 1);
      }
    });
    const pipe = Math.PI * 1.1 ** 2 * SLOW * LENGTH.mixed;
    for (let i = 0; i < BUBBLES.mixed; i++) {
      const u = (tap.gone.all / pipe + i / BUBBLES.mixed) % 1;
      const r = Math.sqrt(((i * 0.618) % 1) * 0.9 + 0.05);
      outletWay(u, [Math.cos(i * 2.39996) * r, Math.sin(i * 2.39996) * r], p);
      put(1);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }

  function arrange(): void {
    for (const g of [wall, wallNear, deck, deckNear, floor, body, bodyNear, base, fixed, housing, housingNear, nut, nutNear, inside, swim, ...hoses]) kit.put(g, 0, H);
    for (const g of [bowl, bowlNear, drain]) kit.put(g, BOWL.x, H);
    for (const g of [nozzle, nozzleNear, cup, fall]) kit.put(g, SPOUT.x, H);
    kit.put(puddle, BOWL.x, H);
    const turn = tap.swing * SWING;
    const reach = tap.lift * SHIFT;
    const [x, z] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
    // With a grain of sand below it the disc stands a little askew.
    const askew = tap.sand && riding === null ? 0.035 : 0;
    for (const g of [top, driver]) {
      kit.put(g, x, H + HEIGHT.fixed + askew * 1.2, z);
      g.rotation.set(0, -turn, askew);
    }
    kit.put(grain, x + Math.cos(turn) * -1.3, H + HEIGHT.fixed + 0.06, z + Math.sin(turn) * -1.3 - 0.75);
    sand.visible = askew > 0;
    kit.put(lever, 0, H + HEIGHT.pivot);
    lever.rotation.set(0, 0, 0);
    lever.quaternion.setFromAxisAngle(UP, -turn).multiply(q.setFromAxisAngle(dir.set(0, 0, 1), Math.asin(reach / ARM)));
    kit.put(pin, 0, H + HEIGHT.pivot);
    pin.rotation.set(0, -turn, 0);
    kit.setPhases(phases);
    pour();
  }

  function pour(): void {
    const together = 1 - smooth(0.05, 0.3, phases.apart);
    tint(hollowWater, tap.flow.all ? tap.flow.degrees : tap.chamber);
    for (const w of [mixed, spoutWater, stream]) tint(w, tap.chamber);
    tint(glassWater, tap.degrees);
    tint(film, tap.degrees);
    for (const mesh of inside.children) mesh.visible = together > 0.5;
    for (const mesh of [...columns, ...waiting]) mesh.visible = phases.apart < 0.6 || waiting.includes(mesh);
    pool.visible = true;
    // Glass
    const level = levelOf(tap.ml);
    inCup.visible = tap.ml > 0.5;
    inCup.scale.y = Math.max(0.01, level - GLASS.floor);
    inCup.position.y = (level + GLASS.floor) / 2;
    const spills = clamp(tap.spill / 60);
    over.visible = spills > 0.01 && together > 0.5;
    const wide = mix(1.4, 7.4, Math.sqrt(spills));
    pond.forEach((half, i) => {
      half.visible = over.visible && (i === 0 || phases.cut < 0.2);
      half.scale.set(wide, 1, wide);
      half.position.y = GLASS.floor - 0.5;
    });
    // Stream: each ring sits where the water is, and is as wide as there is water.
    const [from, to] = [tap.tail.y, tap.head.y];
    jet.visible = tap.streams && together > 0.5;
    if (jet.visible) {
      const at = jetShape.getAttribute('position');
      const strong = Math.max(tap.flow.all, 14);
      for (let i = 0; i <= RINGS; i++) {
        const down = mix(from, to, i / RINGS);
        const r = streamRadius(strong, down);
        for (let j = 0; j <= 24; j++) {
          const a = (j / 24) * 2 * Math.PI;
          // The sieve breaks the stream into strands.
          const rough = 1 + 0.05 * Math.sin(6 * a + down * 0.9) * (1 - down / 14);
          at.setXYZ(i * 25 + j, Math.cos(a) * r * rough, SPOUT.y - down, Math.sin(a) * r * rough);
        }
      }
      at.needsUpdate = true;
      jetShape.computeVertexNormals();
    }
    bead.visible = tap.grows > 0.02 && riding === null && together > 0.5;
    const grown = 0.32 * Math.cbrt(tap.grows);
    bead.scale.set(grown, grown * mix(1, 1.35, tap.grows ** 4), grown);
    bead.position.y = SPOUT.y - grown * 0.55 * tap.grows;
    second.visible = !!tap.falls && riding === null && together > 0.5;
    second.scale.setScalar(0.32);
    second.position.y = SPOUT.y - (tap.falls?.y ?? 0);
    float();
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    tap.step(dt);
    const now = [tap.lift, tap.swing, tap.sand].join('|');
    if (now !== drawn) {
      drawn = now;
      arrange();
      return true;
    }
    if (tap.calm) {
      // The last moment has to be drawn as well: the drop that has just landed is gone.
      const last = !rested || tap.chamber !== seen;
      rested = true;
      seen = tap.chamber;
      if (last) pour();
      return last;
    }
    rested = false;
    pour();
    return true;
  }
  let seen = tap.chamber;
  let rested = false;
  arrange();

  // --- the ride ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const { hollow, sieve } = RIDE;
    if (s < hollow) {
      const u = s / hollow;
      // First the hose, then the tube.
      if (u < 0.35) return lines[0].getPointAt(mix(0.45, 1, u / 0.35), target);
      const t = (u - 0.35) / 0.65;
      return inletWay(-1, mix(0, 1, t), target);
    }
    if (s < sieve) return outletWay((s - hollow) / (sieve - hollow), [-0.1, -0.35], target);
    const t = (s - sieve) / (1 - sieve);
    return target.set(SPOUT.x, mix(4.2, GLASS.floor + 4, t * t), 0);
  };

  return {
    root,
    home: { direction: [4.2, 4.4, -9], target: [8.2 * SCALE, 15.4 * SCALE, 0], size: [32 * SCALE, 32 * SCALE], apartZoom: 0.42, apartShift: [-0.2, 0.9, 0], cutZoom: -0.33, cutShift: [-0.4, 0.66, 0] },
    footprint: [16 * SCALE, 10 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      tap.switch(on);
    },
    input(control, value) {
      if (Number.isNaN(value)) return;
      if (control === 'wasser') tap.wishLift = clamp(value);
      if (control === 'waerme') tap.wishSwing = clamp(value) * 2 - 1;
    },
    value: (control) => (control === 'wasser' ? tap.wishLift : (tap.wishSwing + 1) / 2),
    step,
    setExperiment(on) {
      tap.trouble(on);
    },
    tap(part) {
      if (part === 'hebel' && tap.on) tap.wishLift = tap.wishLift > 0.1 ? 0 : 0.75;
    },
    pathAt: (s, target) => {
      dropPlace(clamp(s), target).y += H;
      return target.multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      if (s === null) {
        if (riding !== null) tap = mine;
      } else {
        if (riding === null) mine = tap;
        tap = new Tap();
        tap.lift = rideLift(s);
        tap.swing = 0;
        tap.flow = { cold: 50, warm: 50, all: 100, degrees: 33.5 };
        tap.gone = { cold: s * 160, warm: s * 160, all: s * 900 };
        tap.ml = 55 + 10 * s;
        tap.degrees = 33.5;
        tap.head.y = tap.room;
      }
      riding = s;
      drawn = '';
      arrange();
    },
  };
}
