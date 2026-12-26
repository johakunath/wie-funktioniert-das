import { CatmullRomCurve3, Color, Group, Mesh, BoxGeometry, TorusGeometry, TubeGeometry, Vector3, type Points, type ShaderMaterial } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { beam, glow, Specks } from '../../engine/light';
import { clamp, mix } from '../../engine/opening';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { Alarm, BAFFLES, BEAM, CASE, END, EYE, FAN, GRAINS, HORN, LAMP, MEET, PAN, ROOM, SEEN, inBeam } from './motion';

const SCALE = 0.1;
/** Lowest point: underside of the wooden base. */
const FOOT = -25;
const CEILING = { x: 14, front: -10, back: 10, thick: 1.8 };
const FANNER = { x: 15.5, y: -22.6 };
const TINT = '#FFC46B';

/** A smoke alarm under a piece of ceiling, and a pan that smokes. Centimetres; the ceiling lies at 0. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -FOOT * SCALE;
  const start = new Alarm();
  const white = palette.shell('#F3F1EA', 0.45);
  const plaster = palette.shell('#D9D5CA', 0.9);
  const dark = palette.solid('#23292B', 0.9);
  const wood = palette.solid('#C99258', 0.65);
  const board = palette.solid('#2F7D54', 0.6);
  const brass = palette.solid('#D3A64B', 0.35, 0.6);
  const orange = palette.solid('#E9782E', 0.45);
  const card = palette.solid('#D8B27A', 0.85);
  const piece = kit.piece.bind(kit);

  // --- ceiling and stand -------------------------------------------------------------------------------------------------------------------
  const { x: X, front, back, thick } = CEILING;
  const [ceiling, ceilingNear] = [piece('decke', [0, 5, 0]), piece('decke', [0, 5, 0])];
  kit.box([2 * X, thick, back], plaster, ceiling, [0, thick / 2, back / 2], 0);
  kit.box([2 * X, thick, -front], plaster, ceilingNear, [0, thick / 2, front / 2], 0.1);
  kit.face(shape([[-X, 0], [X, 0], [X, thick], [-X, thick]]), cut, ceiling, -0.02);
  kit.lid(ceilingNear, [0, 0, -9]);
  const stand = piece('gestell', [0, 0, 0]);
  for (const s of [-1, 1]) kit.box([1.5, thick - FOOT - 1.6, 1.5], wood, stand, [s * (X - 1.6), (thick + FOOT + 1.6) / 2 - thick / 2, back + 0.85], 0.15);
  kit.box([38, 1.6, 22], wood, stand, [1.5, FOOT + 0.8, 0], 0.3);

  // --- housing ---------------------------------------------------------------------------------------------------------------------------------
  const [top, topNear] = [piece('gehaeuse', [0, 1.5, 0]), piece('gehaeuse', [0, 1.5, -6])];
  kit.halves([[-0.05, 0], [-0.05, 7.4], [-0.5, 7.7], [-2.3, CASE], [-2.9, CASE], [-2.9, 7.3], [-2.2, 7.3], [-0.5, 7.1], [-0.5, 0]], white, top, topNear, cut, 56, 'y');
  kit.lid(topNear, [0, 0, -9]);
  const [cap, capNear] = [piece('gehaeuse', [0, -3.4, 0]), piece('gehaeuse', [0, -3.4, -6])];
  kit.halves([[-7.4, 7.2], [-7.4, CASE], [-8, CASE - 0.1], [-9.3, 6.4], [-9.9, 4], [-10, 2.3], [-9.5, 2.3], [-9.4, 3.9], [-8.9, 6], [-7.9, 7.2]], white, cap, capNear, cut, 56, 'y');
  // Bars over the hole of the horn.
  for (const z of [0.5, 1.3]) kit.box([2 * Math.sqrt(2.4 ** 2 - z * z), 0.35, 0.3], white, cap, [0, -9.75, z], 0.05);
  for (const z of [-0.4, -1.2]) kit.box([2 * Math.sqrt(2.4 ** 2 - z * z), 0.35, 0.3], white, capNear, [0, -9.75, z], 0.05);
  kit.lid(capNear, [0, 0, -9]);

  // --- dark chamber: roof, floor, baffles, and the wall between lamp and eye -----------------------------------------------------------
  const [maze, mazeNear] = [piece('labyrinth', [0, -0.8, 0]), piece('labyrinth', [0, -0.8, -6])];
  kit.halves([[ROOM.roof, 0], [ROOM.roof, 7.2], [ROOM.roof - 0.3, 7.2], [ROOM.roof - 0.3, 0]], dark, maze, mazeNear, cut, 48, 'y');
  kit.halves([[ROOM.floor, 0], [ROOM.floor, 7.2], [ROOM.floor + 0.3, 7.2], [ROOM.floor + 0.3, 0]], dark, maze, mazeNear, cut, 48, 'y');
  const n = BAFFLES.count;
  const high = ROOM.roof - ROOM.floor - 0.6;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * Math.PI;
    for (const [r, tilt] of BAFFLES.rows) {
      const at: P3 = [r * Math.cos(a), (ROOM.roof + ROOM.floor) / 2, r * Math.sin(a)];
      kit.box([BAFFLES.long, high, 0.12], dark, at[2] > 0 ? maze : mazeNear, at, 0, [0, -a + tilt, 0]);
    }
  }
  // Ribs on the floor, where the light is swallowed.
  for (let i = 0; i < 6; i++) kit.box([0.12, 0.5, 5.2 - i * 0.35], dark, maze, [1.2 + i * 0.6, ROOM.floor + 0.5, 0.05 + (5.2 - i * 0.35) / 2], 0);
  kit.lid(mazeNear, [0, 0, -9]);
  const wall = piece('wand', [0, 1.4, 0]);
  kit.box([0.45, 1.2, 4.2], dark, wall, [0, -3.75, 1.9], 0.06);

  // --- lamp and eye ------------------------------------------------------------------------------------------------------------------------------
  const aim = (from: P2): number => Math.atan2(MEET[1] - from[1], MEET[0] - from[0]);
  const lamp = piece('lampe', [-1.5, 1.5, -1]);
  const lampTilt = new Group();
  lampTilt.rotation.z = aim(LAMP);
  lamp.add(lampTilt);
  const amber = palette.solid('#E9C98C', 0.15, 0, { clearcoat: 1, emissive: TINT, emissiveIntensity: 0 });
  const bulb = kit.turned('x', [[-0.75, 0], [-0.75, 0.5], [-0.1, 0.5], [0.2, 0.36], [0.33, 0]], amber, lampTilt, [0, 0, 0], 28);
  bulb.userData.moves = true;
  kit.turned('x', [[-0.9, 0], [-0.9, 0.62], [-0.7, 0.62], [-0.7, 0]], steelDark, lampTilt, [0, 0, 0], 24);
  const eye = piece('auge', [1.5, 1.5, -1]);
  const eyeTilt = new Group();
  eyeTilt.rotation.z = aim(EYE);
  eye.add(eyeTilt);
  kit.turned('x', [[-0.75, 0], [-0.75, 0.62], [0.3, 0.62], [0.3, 0.48], [0, 0.48], [0, 0]], steel, eyeTilt, [0, 0, 0], 28);
  const pupil = palette.solid('#3A2F63', 0.12, 0.2, { clearcoat: 1, emissive: TINT, emissiveIntensity: 0 });
  const lens = kit.turned('x', [[0, 0], [0, 0.46], [0.16, 0.3], [0.22, 0]], pupil, eyeTilt, [0, 0, 0], 28);
  lens.userData.moves = true;
  // Their legs go up through the roof to the board.
  for (const [g, y, s] of [[lamp, LAMP[1], -1], [eye, EYE[1], 1]] as const) for (const d of [0.25, 0.65]) kit.bar('y', 0.07, 1.7, steel, g, [s * d, -1.95 - y, 0.1], 8);

  // --- electronics --------------------------------------------------------------------------------------------------------------------------------
  const chips = piece('rechner', [0, 2.6, 0]);
  kit.box([10.6, 0.25, 4.3], board, chips, [0, -2.05, 2.2], 0.04);
  kit.box([2.2, 0.45, 1.7], black, chips, [0.2, -1.7, 1.5], 0.05);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) kit.box([0.14, 0.12, 0.35], steel, chips, [-0.68 + i * 0.35, -1.86, 1.5 + s * 0.98], 0);
  for (const [x, z] of [[-1.9, 1.1], [-1.9, 2.2], [2.4, 1.1]]) kit.box([0.8, 0.3, 0.45], z > 2 ? brass : black, chips, [x, -1.78, z], 0.03);
  kit.bar('y', 0.4, 0.95, brass, chips, [3.2, -1.45, 1.7], 18);
  kit.bar('y', 0.4, 0.95, steelDark, chips, [3.2, -1.45, 2.9], 18);
  const battery = piece('batterie', [-1.5, 3.4, 0]);
  kit.bar('x', 0.62, 2.8, orange, battery, [-4.4, -1.3, 1], 28);
  kit.bar('x', 0.62, 0.5, steelDark, battery, [-2.8, -1.3, 1], 28);
  kit.bar('x', 0.22, 0.25, chrome, battery, [-2.45, -1.3, 1], 16);

  // --- horn, button, wires -----------------------------------------------------------------------------------------------------------------------
  const holder = piece('hupe', [0, -2, 0]);
  kit.halves([[-7.75, 2.1], [-7.75, 2.75], [-9.1, 2.75], [-9.1, 2.35], [-8.2, 2.35], [-8.2, 2.1]], black, holder, null, black, 40, 'y');
  const disc = piece('hupe', [0, -2, -1]);
  kit.bar('y', 2.3, 0.14, brass, disc, [0, 0, 0], 44);
  kit.bar('y', 1.5, 0.1, palette.solid('#EDEBE2', 0.6), disc, [0, -0.1, 0], 40);
  const button = piece('knopf', [0, -3.4, 0]);
  kit.turned('y', [[-0.6, 0], [-0.6, 0.75], [-0.4, 0.95], [1.1, 0.95], [1.1, 0]], orange, button, [0, 0, 0], 28);
  const wires = piece('kabel', [0, -1, 0]);
  const cable = (points: P3[], m = black): void => void kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, 0.1, 8), m, wires);
  cable([[4.9, -2.1, 1.6], [5.1, -3, 1.8], [5.1, -7.4, 1.8], [4.4, -8.2, 1.2], [2.2, -8.35, 0.8]], orange);
  cable([[5.3, -2.1, 1.9], [5.4, -3, 2.1], [5.4, -7.4, 2.1], [4.4, -8.5, 1.8], [2, -8.45, 1.2]]);
  cable([[-5, -2.1, 2], [-5.1, -3, 2.2], [-5.1, -7.4, 2.2], [-4.9, -8.2, 1.4], [-4.7, -8.5, 0.6]]);

  // --- stove, pan, pancake -----------------------------------------------------------------------------------------------------------------------
  const stove = piece('herd', [0, 0, 0]);
  kit.box([15, 1.6, 13], steel, stove, [0, FOOT + 2.4, 0], 0.35);
  kit.turned('y', [[0, 0], [0, 5.2], [0.5, 5.2], [0.6, 5], [0.6, 0]], black, stove, [0, FOOT + 3.2, 0], 44);
  kit.bar('z', 0.7, 0.7, orange, stove, [5.2, FOOT + 2.4, -6.7], 24);
  kit.box([0.18, 0.9, 0.1], black, stove, [5.2, FOOT + 2.4, -7.1], 0);
  const pan = piece('pfanne', [0, 1.5, 0]);
  const low = FOOT + 3.8;
  kit.turned('y', [[low, 0], [low, 4.9], [low + 1.7, 6.2], [low + 1.9, 6.3], [low + 1.9, 6.05], [low + 0.3, 4.75], [low + 0.3, 0]], steelDark, pan, [0, 0, 0], 56);
  kit.box([7.5, 0.5, 1.4], black, pan, [-9.3, low + 1.7, -1.6], 0.2, [0, -0.17, 0.05]);
  const cake = piece('pfannkuchen', [0, 3.6, 0]);
  const edge = Array.from({ length: 40 }, (_, i): Corner => {
    const a = (i / 40) * 2 * Math.PI;
    const r = 4.3 + 0.16 * Math.sin(3 * a) + 0.1 * Math.sin(7 * a + 1);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  kit.plate(shape(edge), 0.4, palette.solid('#D9A24E', 0.8), cake, 0, 0.12).rotation.x = -Math.PI / 2;
  const burnt = Array.from({ length: 36 }, (_, i): Corner => {
    const a = (i / 36) * 2 * Math.PI;
    const r = 3 + 0.4 * Math.sin(2 * a + 0.5) + 0.22 * Math.sin(5 * a);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  kit.plate(shape(burnt), 0.1, palette.solid('#3B2A20', 0.95), cake, 0, 0).rotation.x = -Math.PI / 2;
  cake.children[cake.children.length - 1].position.y = 0.36;
  const water = piece('wasser', [0, 3.6, 0]);
  kit.bar('y', 5.6, 0.1, palette.solid('#BFE0E6', 0.05, 0, { clearcoat: 1 }), water, [0, 0, 0], 48);
  for (let i = 0; i < 26; i++) {
    const [r, a] = [5 * Math.sqrt((i + 0.5) / 26), i * 2.4];
    kit.ball(0.2 + 0.16 * ((i * 7) % 5) * 0.4, palette.solid('#EAF6F7', 0.1, 0, { clearcoat: 1 }), water, [r * Math.cos(a), 0.05, r * Math.sin(a)], [1, 0.6, 1], 12);
  }

  // --- a piece of cardboard to fan with --------------------------------------------------------------------------------------------------
  const fan = piece('faecher', [2, 0, 0]);
  const leaf: Corner[] = [[-0.7, 1], [-1, 3], ...Array.from({ length: 21 }, (_, i): Corner => {
    const a = Math.PI + 0.55 - (i / 20) * (Math.PI + 1.1);
    return [4.6 * Math.cos(a), 10 + 5 * Math.sin(a)];
  }), [1, 3], [0.7, 1]];
  kit.plate(shape(leaf), 0.3, card, fan, 0, 0.06).rotation.y = Math.PI / 2;
  kit.box([0.7, 4.4, 1.3], orange, fan, [0, 1.8, 0], 0.2);
  kit.bar('z', 0.45, 2.4, chrome, fan, [0, 0, 0], 20);
  // It blows from the near left to the far right.
  fan.rotation.order = 'YXZ';
  const foot = piece('faecher', [2, 0, 0]);
  for (const z of [-1.5, 1.5]) kit.box([1.8, 2.6, 0.7], wood, foot, [0, -0.3, z], 0.2);

  kit.bake();

  // --- light, smoke, sound ------------------------------------------------------------------------------------------------------------------------
  const rays = piece('strahl', [0, 0, 0]);
  const long = Math.hypot(END[0] - LAMP[0], END[1] - LAMP[1]);
  const cone = beam(BEAM.from, mix(BEAM.from, BEAM.to, 2), long * 1.25, TINT);
  cone.mesh.scale.x = 0.8;
  cone.mesh.position.set(LAMP[0], LAMP[1], 0);
  cone.mesh.rotation.z = aim(LAMP);
  const spot = glow(3, TINT);
  spot.mesh.position.set(LAMP[0] + 0.3, LAMP[1] - 0.1, -0.3);
  rays.add(cone.mesh, spot.mesh);
  const back1 = piece('streulicht', [0, 0, 0]);
  const rayMat = palette.solid(TINT, 0.6, 0, { emissive: TINT, emissiveIntensity: 1, transparent: true, opacity: 0, depthWrite: false });
  const bounced = Array.from({ length: 5 }, (_, i) => {
    const m = new Mesh(new BoxGeometry(1, 0.09, 0.09).translate(0.5, 0, 0), rayMat);
    m.userData.moves = true;
    m.renderOrder = 8;
    m.castShadow = false;
    // From somewhere in the light to somewhere on the eye.
    const u = (i - 2) / 2;
    const from: P2 = [MEET[0] + u * 1.3, MEET[1] - u * 0.45];
    const to: P2 = [EYE[0] - 0.25 + 0.1 * u, EYE[1] - 0.1 + 0.28 * u];
    m.position.set(from[0], from[1], -0.1);
    m.rotation.z = Math.atan2(to[1] - from[1], to[0] - from[0]);
    m.scale.x = Math.hypot(to[0] - from[0], to[1] - from[1]);
    back1.add(m);
    return m;
  });
  const cloud = piece('rauch', [0, 0, 0]);
  const smoke = new Specks(GRAINS, '#8B9092', '#5E6466', 0.75);
  const sparks = new Specks(GRAINS, '#FFE2AC', TINT, 0.3);
  (sparks.points as Points).renderOrder = 9;
  cloud.add(smoke.points, sparks.points);
  // Specks cannot be tapped, so an unseen body stands in the column of smoke.
  const body = kit.ball(3.4, palette.solid('#8B9092', 1, 0, { transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), cloud, [0, -15, 0], [1, 1.1, 1], 16);
  body.userData.moves = true;
  body.castShadow = body.receiveShadow = false;
  const [GREY, GREYER, STEAM, STEAMY] = ['#8B9092', '#5E6466', '#FFFFFF', '#DCE6E8'].map((c) => new Color(c));
  const paint = (smoke.points.material as ShaderMaterial).uniforms;
  const waves = [0, 1, 2, 3].map(() => {
    const m = new Mesh(new TorusGeometry(1, 0.012, 8, 72).rotateX(Math.PI / 2), palette.solid('#F2B632', 0.6, 0, { transparent: true, opacity: 0, depthWrite: false }));
    m.userData.moves = true;
    m.castShadow = false;
    m.renderOrder = 8;
    m.raycast = () => {};
    root.add(m);
    return m;
  });

  let state = start;
  let rider: Alarm | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;

  function arrange(): void {
    for (const g of [ceiling, ceilingNear, stand, top, topNear, cap, capNear, maze, mazeNear, wall, chips, battery, holder, wires, stove, pan, rays, back1, cloud]) kit.put(g, 0, 0);
    kit.put(lamp, ...LAMP);
    kit.put(eye, ...EYE);
    const beeps = state.beeps || (riding !== null && riding > 0.93);
    kit.put(disc, 0, -8.55 + (beeps ? 0.07 * Math.sin(state.loud * 400) : 0));
    kit.put(button, -4.7, -9.45 + (state.test > HORN.test - 0.3 ? 0.4 : 0));
    kit.put(cake, 0, state.steam ? FOOT - 30 : low + 0.5);
    kit.put(water, 0, state.steam ? low + 1 + 0.04 * Math.sin(state.puff * 40) : FOOT - 30);
    cake.visible = !state.steam;
    water.visible = state.steam;
    kit.put(foot, FANNER.x, FANNER.y);
    kit.put(fan, FANNER.x, FANNER.y, 0, (state.fan - 0.5) * 2 * FAN.swing);
    fan.rotation.y = foot.rotation.y = 0.65;

    // Light: a flash of the lamp, and what the smoke throws to the side.
    const near = phases.apart < 0.05 && (phases.cut > 0.3 || riding !== null);
    const on = state.lit;
    amber.emissiveIntensity = on ? 1.6 : 0;
    cone.set(on && near ? 0.95 : 0);
    spot.set(on && near ? 0.9 : 0);
    const more = clamp((state.light - SEEN.dark) / (SEEN.alarm - SEEN.dark));
    rayMat.opacity = 0.95 * more;
    for (const m of bounced) m.visible = on && near && more > 0.04;
    pupil.emissiveIntensity = on ? 0.9 * more : 0;

    const { smoke: air } = state;
    paint.uColor.value.copy(state.steam ? STEAM : GREY);
    paint.uShade.value.copy(state.steam ? STEAMY : GREYER);
    cloud.visible = phases.apart < 0.3;
    body.visible = state.puff > 0 || riding !== null;
    for (let i = 0; i < GRAINS; i++) {
      const alive = air.age[i] >= 0;
      const p: P3 = alive ? air.at(i) : [0, PAN, 0];
      const s = air.strength(i);
      const within = alive && air.inside(i);
      // In the chamber the grains are small and clear, outside they are clouds.
      smoke.put(i, ...p, within ? 0.9 : 2.6, s * (within ? 0.55 : 0.3));
      const shines = within && on && near && inBeam([p[0], p[1], p[2] * 0.35]);
      sparks.put(i, ...p, 0.42, shines ? s : 0);
    }
    smoke.done();
    sparks.done();

    waves.forEach((m, i) => {
      const u = (state.loud * 0.9 + i / 4) % 1;
      m.visible = beeps && riding === null && phases.apart < 0.05;
      m.position.set(0, -10.2 - 1.5 * u, 0);
      m.scale.setScalar(3 + 13 * u);
      m.material.opacity = 0.9 * (1 - u) ** 1.5;
    });
    kit.setPhases(phases);
    cake.visible = !state.steam;
    water.visible = state.steam;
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

  // --- the ride: with a grain of smoke, then with the light it throws ------------------------------------------------------------------------
  const LINE: [number, P3][] = [
    [0, [0, PAN + 0.8, -1]],
    [0.12, [-3, -14.5, -1]],
    [0.22, [-8.4, -10.6, -0.8]],
    [0.3, [-9.3, -6.6, -0.6]],
    [0.4, [-6.3, -5.9, -0.6]],
    [0.48, [-3, -6, -0.6]],
    [0.56, [MEET[0], MEET[1], -0.6]],
    [0.62, [MEET[0], MEET[1], -0.6]],
    [0.72, [EYE[0] - 0.4, EYE[1] - 0.2, -0.6]],
    [0.78, [4.2, -2.4, -0.4]],
    [0.84, [0.4, -1.3, 0.6]],
    [0.88, [0.4, -1.3, 0.6]],
    [0.92, [4.9, -2.4, 0.6]],
    [0.96, [5, -7.4, 0.6]],
    [1, [0.8, -8.8, -0.6]],
  ];
  function pathAt(s: number, target: Vector3): Vector3 {
    let i = 0;
    while (i < LINE.length - 2 && s > LINE[i + 1][0]) i++;
    const [[a, p], [b, q]] = [LINE[i], LINE[i + 1]];
    const u = clamp((s - a) / (b - a));
    return target.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u)).multiplyScalar(SCALE).add(root.position);
  }

  const S = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [1.6, 0.9, -8],
      target: [S(1.5), S(13.6), 0],
      size: [S(37), S(30)],
      cutZoom: -0.24,
      cutShift: [S(-1), S(2.6), 0],
      apartZoom: 0.1,
      apartShift: [0, S(1.5), 0],
    },
    footprint: [S(21), S(13)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(value) {
      if (value) state.on = true;
      else state.off();
      rested = false;
    },
    input(control, value) {
      if (control === 'rauch' && value) state.burn();
      if (control === 'pruefen' && value) state.press();
      if (control === 'wedeln') state.goal = clamp(value);
      rested = false;
    },
    value: (control) => (control === 'wedeln' ? state.goal : 0),
    step,
    setExperiment(value) {
      state.steam = value;
      if (value) state.burn();
      rested = false;
    },
    sound(): Sound {
      return { tones: [{ hz: HORN.hz, power: riding === null && state.beeps ? 0.7 : 0 }], hiss: 0 };
    },
    pathAt: (s, target) => pathAt(clamp(s), target),
    ride(s) {
      if (s === null) state = start;
      else {
        if (!rider) {
          // A pan that has been smoking for a while.
          rider = new Alarm();
          for (let i = 0; i < 260; i++) rider.smoke.step(0.03, 32, 0);
        }
        state = rider;
        state.on = true;
        state.clock = s > 0.42 ? 0 : 1e3;
        state.loud = s * 3;
      }
      riding = s;
      rested = false;
      arrange();
    },
  };
}
