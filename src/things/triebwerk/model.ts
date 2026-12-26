import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TubeGeometry, Vector3, type IUniform, type MeshPhysicalMaterial, type Object3D } from 'three';
import { inset, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { AIR, COLD, COWL, DUCT, FULL, HOT, HUB, INNER, Jet, OUTER, SKIN, SLIDE, WHEELS, along, backAt, coldAt, heatAt, hotAt, rideAt, type Wheel } from './motion';

const SCALE = 0.86;
const AXIS = 1.36; // height of the shafts above the floor
const BEAM = 2.96;
const HANG = 0.26; // the engine hangs on arms of this length
const WALL = 0.022;

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut, black } = palette;
  root.scale.setScalar(SCALE);
  /** The near half of everything round goes away with the cut, and comes back when the pieces float apart. */
  const near: IUniform<number> = { value: 0 };
  const slowTurn: IUniform<number> = { value: 0 };
  const fastTurn: IUniform<number> = { value: 0 };
  const wedge = (material: MeshPhysicalMaterial, turn?: IUniform<number>): MeshPhysicalMaterial => palette.wedge(material, { angle: near, turn });

  const white = palette.shell('#EDEFEC', 0.32, 0, { clearcoat: 0.7 });
  const lining = palette.shell('#C9CFD0', 0.6, 0.1, { side: 2 });
  const lipSteel = palette.shell('#E8ECEE', 0.16, 0.9);
  const honeycomb = palette.solid('#E0D3B8', 0.8, 0, { side: 2 });
  const cowlSkin = palette.shell('#AEB6B9', 0.4, 0.5, { side: 2 });
  const caseSkin = palette.shell('#8E9A9F', 0.45, 0.5, { side: 2 });
  const hotSkin = palette.shell('#B59A7C', 0.4, 0.6, { side: 2 });
  const liner = palette.solid('#A8764A', 0.5, 0.5, { side: 2 });
  const amber = '#EBA92C';
  const copper = '#C06A3A';
  const [slowMetal, fastMetal] = [palette.solid(amber, 0.4, 0.25), palette.solid(copper, 0.38, 0.45)];
  const [slowDrum, fastDrum] = [wedge(palette.solid(amber, 0.4, 0.25, { side: 2 }), slowTurn), wedge(palette.solid(copper, 0.38, 0.45, { side: 2 }), fastTurn)];
  const fanBlade = palette.solid('#4C585D', 0.32, 0.55, { side: 2, clearcoat: 0.6 });
  const [slowBlade, fastBlade] = [wedge(palette.solid('#D6DBDD', 0.3, 0.75, { side: 2 }), slowTurn), wedge(palette.solid('#D6DBDD', 0.3, 0.75, { side: 2 }), fastTurn)];
  const hotBlade = wedge(palette.solid('#B9A48C', 0.35, 0.6, { side: 2, emissive: '#FF7A1A', emissiveIntensity: 0 }), fastTurn);
  const warmBlade = wedge(palette.solid('#BFB19E', 0.35, 0.6, { side: 2, emissive: '#FF7A1A', emissiveIntensity: 0 }), slowTurn);
  const vaneSteel = wedge(palette.solid('#5D7681', 0.45, 0.4, { side: 2 }));
  const flameSkin = palette.solid('#FFB43A', 0.6, 0, { emissive: '#FF9A1F', emissiveIntensity: 1.2, transparent: true, opacity: 0.9, side: 2 });
  const brass = palette.solid('#D3B25A', 0.3, 0.8);
  const petrol = palette.solid('#3E7078', 0.5, 0.15, { clearcoat: 0.3 });
  const concrete = palette.solid('#B9BDBB', 0.95);
  const yellow = palette.solid('#E8B73A', 0.7);
  const dialWhite = palette.solid('#F6F4EC', 0.5);
  const orange = palette.solid('#E2762A', 0.45, 0, { clearcoat: 0.4 });

  // --- test stand: floor, crane, spring and dial -----------------------------------------------------------------------------------------------
  const floor = kit.piece('pruefstand');
  kit.box([5.8, 0.12, 3.4], concrete, floor, [-0.3, 0, 0.1], 0.03);
  for (const z of [-1.4, 1.65]) kit.box([5.4, 0.012, 0.07], yellow, floor, [-0.3, 0.063, z], 0);
  const stand = kit.piece('pruefstand', [0, 0, 1.9]);
  const POST = 1.42;
  for (const x of [-1.15, 0.95]) {
    kit.box([0.5, 0.06, 0.6], petrol, stand, [x, 0.09, POST], 0.02);
    kit.box([0.24, BEAM, 0.24], petrol, stand, [x, 0.06 + BEAM / 2, POST], 0.03);
    kit.box([0.2, 0.2, POST + 0.1], petrol, stand, [x, BEAM + 0.0, POST / 2 + 0.05], 0.03);
    kit.rod([x, BEAM - 0.75, POST - 0.05], [x, BEAM - 0.08, POST - 0.72], 0.055, petrol, stand);
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.2, 0.2]) kit.bar('y', 0.03, 0.05, steel, stand, [x + dx, 0.14, POST + dz], 6);
  }
  kit.box([3.5, 0.2, 0.24], petrol, stand, [0.35, BEAM, 0], 0.03);
  const HOOK = BEAM - 0.13;
  for (const x of [-0.75, 0.5]) for (const z of [-0.1, 0.1]) kit.box([0.12, 0.12, 0.03], steelDark, stand, [x, HOOK, z], 0.01);

  const DIAL: P3 = [1.75, BEAM + 0.02, -0.2];
  const scale = kit.piece('waage', [0.4, 0.5, 0]);
  kit.box([0.1, 0.42, 0.16], steelDark, scale, [1.68, BEAM - 0.28, 0], 0.02);
  kit.bar('z', 0.34, 0.12, steelDark, scale, DIAL, 48);
  kit.bar('z', 0.31, 0.02, dialWhite, scale, [DIAL[0], DIAL[1], DIAL[2] - 0.062], 48);
  // Zero sits at ten o'clock, full thrust at half past four. Seen from the front, +x is on the left.
  const angleOf = (share: number): number => mix(2.35, -1.05, share);
  const tick = (share: number, r0: number, r1: number, wide: number, material: MeshPhysicalMaterial): void => {
    const a = angleOf(share);
    const bar = kit.box([r1 - r0, wide, 0.012], material, scale, [DIAL[0] - Math.cos(a) * ((r0 + r1) / 2), DIAL[1] + Math.sin(a) * ((r0 + r1) / 2), DIAL[2] - 0.076], 0);
    bar.rotation.z = -a;
  };
  for (let i = -2; i <= 10; i++) tick(i / 10, i % 5 ? 0.24 : 0.2, 0.28, i === 0 ? 0.026 : 0.014, i < 0 ? orange : black);
  const needle = kit.piece('waage', [0.4, 0.5, 0]);
  kit.box([0.27, 0.026, 0.014], orange, needle, [-0.1, 0, 0], 0.004);
  kit.bar('z', 0.04, 0.03, black, needle, [0, 0, 0], 20);
  const PUSH = HOOK - HANG + 0.1; // height of the push rod
  const spring = kit.piece('waage', [0.4, 0.5, 0]);
  const coil = kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 8 * 14 + 1 }, (_, i) => new Vector3(i / (8 * 14), 0.075 * Math.cos((i / 14) * 2 * Math.PI), 0.075 * Math.sin((i / 14) * 2 * Math.PI)))), 200, 0.016, 7), steel, spring);
  coil.userData.moves = true;

  // --- a small plane, to show where such an engine hangs ----------------------------------------------------------------------------------------------
  const plane = kit.piece('flugzeug', [-0.3, 0.9, 0.6]);
  kit.put(plane, -1.0, BEAM + 0.42, 0);
  plane.rotation.y = -0.35;
  kit.bar('y', 0.018, 0.3, steel, plane, [0, -0.17, 0], 12);
  kit.bar('y', 0.1, 0.02, steelDark, plane, [0, -0.31, 0], 32);
  const body: P2[] = [[0.62, 0], [0.6, 0.03], [0.55, 0.055], [0.45, 0.075], [-0.25, 0.075], [-0.45, 0.055], [-0.62, 0.02], [-0.64, 0]];
  const paint = palette.solid('#F2F3F0', 0.3, 0, { clearcoat: 0.8 });
  kit.turned('x', [...body].reverse(), paint, plane, [0, 0, 0], 28);
  const wing = (points: Corner[], y: number, deep: number, tilt = 0): void => {
    for (const side of [-1, 1]) {
      const flat = shape(side > 0 ? points : points.map(([a, b]): Corner => [a, -b]).reverse());
      const mesh = kit.add(new ExtrudeGeometry(flat, { depth: deep, bevelEnabled: false }).rotateX(Math.PI / 2), paint, plane, [0, y, 0]);
      mesh.rotation.x = -side * tilt;
    }
  };
  wing([[0.17, 0.03], [-0.13, 0.62], [-0.2, 0.62], [-0.1, 0.2], [-0.12, 0.03]], -0.03, 0.014, 0.08);
  wing([[-0.44, 0.02], [-0.56, 0.22], [-0.61, 0.22], [-0.59, 0.02]], 0.03, 0.01, 0.06);
  kit.plate(shape([[-0.4, 0.05], [-0.57, 0.27], [-0.65, 0.27], [-0.61, 0.03]]), 0.014, orange, plane, 0, 0.003);
  for (const z of [-0.21, 0.21]) {
    kit.turned('x', [[-0.1, 0.026], [-0.02, 0.042], [0.09, 0.044], [0.1, 0.036], [0.05, 0.03]], orange, plane, [0.12, -0.075, z], 20);
    kit.box([0.12, 0.05, 0.01], paint, plane, [0.05, -0.04, z], 0.003);
  }
  for (let i = 0; i < 9; i++) for (const z of [-1, 1]) kit.box([0.016, 0.018, 0.01], black, plane, [0.36 - i * 0.07, 0.022, z * 0.0715], 0);

  // --- engine: everything hangs on two arms and can swing a little ------------------------------------------------------------------------------------------
  const hung: { group: Group; back: number; turn?: IUniform<number> }[] = [];
  /** `back` 1: slides with the reverser. */
  const part = (name: string | null, apart: P3, turn?: IUniform<number>, back = 0): Group => {
    const group = kit.piece(name, apart);
    hung.push({ group, back, turn });
    return group;
  };
  const slice = (line: P2[], from: number, to: number): P2[] => [[from, along(line, from)], ...line.filter(([x]) => x < from - 1e-6 && x > to + 1e-6), [to, along(line, to)]];
  const by = (line: P2[], d: number): P2[] => line.map(([x, r]) => [x, r + d]);
  /** A thin wall that follows a line. */
  const thin = (line: P2[], d = WALL): P2[] => [...line, ...by(line, d).reverse()];
  /** Many points along a line, so that the light runs softly. */
  const fine = (line: P2[], n = 5): P2[] => line.flatMap(([a, r], i): P2[] => (i === line.length - 1 ? [[a, r]] : Array.from({ length: n }, (_, k): P2 => [mix(a, line[i + 1][0], k / n), mix(r, line[i + 1][1], k / n)])));
  const round = (line: P2[]): P2[] => {
    const curve = new CatmullRomCurve3(line.map(([a, r]) => new Vector3(a, r, 0)), false, 'centripetal');
    return curve.getPoints(line.length * 4).map((p): P2 => [p.x, p.y]);
  };

  const FAR: P3 = [0, 0.1, 1.15];
  const NEAR: P3 = [0, 2.35, 0.2];
  const cowlFar = part('haube', FAR);
  const cowlNear = part('haube', NEAR);
  const [LIP, SPLIT] = [1.36, -0.3];
  const lipIn = round([[1.62, 0.87], [1.585, 0.822], [1.5, 0.79], [LIP, along(DUCT, LIP)]]);
  const lipOut = round([[1.62, 0.87], [1.6, 0.915], [1.53, 0.957], [LIP, along(SKIN, LIP)]]);
  kit.halves([...lipIn, ...[...lipOut].reverse().slice(0, -1)], lipSteel, cowlFar, cowlNear, cut, 44);
  const wallIn = round(slice(DUCT, LIP, SPLIT));
  const wallOut = round(slice(SKIN, LIP, SPLIT));
  const ring: P2[] = [...wallIn, ...[...wallOut].reverse()];
  // Outside white paint, inside a grey lining.
  const halfRound = (line: P2[], material: MeshPhysicalMaterial, far: Object3D, close: Object3D): void => {
    kit.turned('x', line, material, far, [0, 0, 0], 44, -Math.PI / 2, Math.PI);
    kit.turned('x', line, material, close, [0, 0, 0], 44, Math.PI / 2, Math.PI);
  };
  halfRound([...wallOut].reverse(), white, cowlFar, cowlNear);
  halfRound(wallIn, lining, cowlFar, cowlNear);
  for (const s of [-1, 1]) {
    const edge = ring.map(([a, r]): Corner => [a, s * r]);
    kit.face(shape(edge), cut, cowlFar, 0);
    kit.face(shape(inset(edge, 0.022)), honeycomb, cowlFar, -0.002);
  }
  // The sleeve behind it: hollow in front, because the grids of the reverser hide in there.
  const sleeveFar = part('haube', [-0.35, 0.1, 1.15], undefined, 1);
  const sleeveNear = part('haube', [-0.35, 2.35, 0.2], undefined, 1);
  const NEST = -0.68;
  const [sleeveIn, sleeveOut] = [round(slice(DUCT, SPLIT - 0.003, -1.1)), round(slice(SKIN, SPLIT - 0.003, -1.1))];
  const front = (line: P2[]): P2[] => line.filter(([x]) => x > NEST);
  const fork: P2[] = [...sleeveIn, ...[...sleeveOut].reverse(), ...by(front(sleeveOut), -WALL), ...by(front(sleeveIn), WALL).reverse()];
  halfRound([...sleeveOut].reverse(), white, sleeveFar, sleeveNear);
  halfRound(sleeveIn, lining, sleeveFar, sleeveNear);
  halfRound(by(front(sleeveOut), -WALL), lining, sleeveFar, sleeveNear);
  halfRound(by(front(sleeveIn), WALL).reverse(), lining, sleeveFar, sleeveNear);
  for (const s of [-1, 1]) {
    kit.face(shape(fork.map(([a, r]): Corner => [a, s * r])), cut, sleeveFar, 0);
    const solid: P2[] = [...sleeveIn.filter(([x]) => x < NEST - 0.03), ...sleeveOut.filter(([x]) => x < NEST - 0.03).reverse()];
    kit.face(shape(inset(solid.map(([a, r]): Corner => [a, s * r]), 0.018)), honeycomb, sleeveFar, -0.002);
  }

  // --- reverser: grids that turn the wind forwards, and doors that shut its way ---------------------------------------------------------------------------------
  const grid = part('umkehr', [-0.35, 0.1, 1.05]);
  const gridSteel = wedge(palette.solid('#D9822B', 0.45, 0.2, { side: 2 }));
  const [G0, G1] = [-0.34, -0.64];
  const roof = (x: number): number => along(SKIN, x) - 0.045;
  for (let i = 0; i < 6; i++) {
    const x = mix(G0, G1, (i + 0.5) / 6);
    const high = roof(x);
    kit.turned('x', [[x - 0.018, 0.845], [x - 0.005, mix(0.845, high, 0.5)], [x + 0.022, high]], gridSteel, grid, [0, 0, 0], 60);
  }
  for (const x of [G0 + 0.01, G1 - 0.01]) kit.turned('x', [[x - 0.008, 0.845], [x - 0.008, roof(x)], [x + 0.008, roof(x)], [x + 0.008, 0.845]], gridSteel, grid, [0, 0, 0], 60);
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * 2 * Math.PI;
    const rib = kit.face(shape([[G0, 0.845], [G0, roof(G0)], [G1, roof(G1)], [G1, 0.845]]), gridSteel, grid);
    rib.geometry.rotateX(a);
  }
  const HINGE = -0.36;
  const doors: Group[] = [];
  const doorPaint = palette.solid('#E58E35', 0.45, 0.1, { side: 2 });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * 2 * Math.PI; // from the top towards +z
    const holder = new Group();
    holder.rotation.x = a;
    holder.userData.part = 'umkehr';
    (Math.sin(a) > 0 ? sleeveFar : sleeveNear).add(holder);
    const door = new Group();
    door.userData.part = 'umkehr';
    door.position.set(HINGE, 0.762, 0);
    holder.add(door);
    // Lying: it points back along the wall. Shut: it points at the core.
    kit.add(new ExtrudeGeometry(shape([[0, -0.19], [0.235, -0.14], [0.235, 0.14], [0, 0.19]]), { depth: 0.012, bevelEnabled: false }).rotateX(Math.PI / 2).rotateY(Math.PI), doorPaint, door);
    doors.push(door);
  }

  // --- core: cowl, case and standing blades -----------------------------------------------------------------------------------------------------------------
  const coreFar = part('gehaeuse', [0, 0, 0.75]);
  const coreNear = part('gehaeuse', [-1.75, 1.0, -0.3]);
  const cowlLine = round(COWL);
  kit.halves(thin(cowlLine, -0.016), cowlSkin, coreFar, coreNear, cut, 40);
  const lineOf = (from: number, to: number): P2[] => fine(slice(OUTER, from, to), 3);
  kit.halves(thin(lineOf(0.45, -0.68)), caseSkin, coreFar, coreNear, cut, 36);
  kit.halves(thin(lineOf(-0.68, -1.02)), hotSkin, coreFar, coreNear, cut, 36);
  kit.halves(thin(lineOf(-1.02, -1.5)), hotSkin, coreFar, coreNear, cut, 36);
  const nozzle = part('schubduese', [-1.75, 0, 0]);
  const nozzleSkin = wedge(palette.solid('#8D7A66', 0.38, 0.7, { side: 2 }));
  kit.turned('x', [...thin(round(slice(OUTER, -1.5, -1.78)), 0.014), [-1.5, along(OUTER, -1.5)] as P2], nozzleSkin, nozzle, [0, 0, 0], 48);
  const plug = round(slice(INNER, -1.5, -2.1));
  kit.turned('x', [...plug].reverse(), nozzleSkin, nozzle, [0, 0, 0], 48);
  for (const s of [-1, 1]) {
    kit.face(shape(thin(plug.filter(([, r]) => r > 0.03), -WALL).map(([a, r]): Corner => [a, s * r])), cut, nozzle, 0);
    kit.face(shape(thin(round(slice(OUTER, -1.5, -1.78)), 0.014).map(([a, r]): Corner => [a, s * r])), cut, nozzle, 0);
  }

  /** A ring of blades round the x axis. `lean` is the angle against the axis at the foot and at the tip, `bow` how hollow it is. */
  const blades = (x: number, count: number, foot: number, tip: number, chord: [number, number], lean: [number, number], bow: number, material: MeshPhysicalMaterial, parent: Object3D, shift = 0): void => {
    const [N, M] = [foot > 0.3 && tip > 0.6 ? 9 : 3, 4];
    const at: number[] = [];
    const index: number[] = [];
    for (let b = 0; b < count; b++) {
      const middle = ((b + shift) / count) * 2 * Math.PI;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const r = mix(foot, tip, t);
        const [angle, long] = [mix(lean[0], lean[1], Math.sqrt(t)), mix(chord[0], chord[1], t)];
        for (let j = 0; j <= M; j++) {
          const u = 0.5 - j / M; // from the front edge to the rear edge
          const hollow = bow * long * (1 - 4 * u * u);
          const side = u * long * Math.sin(angle) + hollow * Math.cos(angle);
          const a = middle + side / r;
          at.push(x + u * long * Math.cos(angle) - hollow * Math.sin(angle), r * Math.cos(a), r * Math.sin(a));
        }
        if (i < N)
          for (let j = 0; j < M; j++) {
            const p = b * (N + 1) * (M + 1) + i * (M + 1) + j;
            index.push(p, p + M + 1, p + 1, p + 1, p + M + 1, p + M + 2);
          }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    kit.add(g, material, parent);
  };
  const vanes = part('leitrad', [0, 0, 0.75]);
  const between = (x: number, count: number, lean: number, bow: number, chord = 0.045): void => blades(x, count, along(INNER, x) + 0.012, along(OUTER, x) + 0.004, [chord, chord], [lean, lean], bow, vaneSteel, vanes);
  const wheels = (kind: Wheel['kind'], slow: boolean): Wheel[] => WHEELS.filter((w) => w.kind === kind && w.slow === slow);
  for (const { x } of wheels('press', true)) between(x - 0.055, 32, -0.4, 0.1);
  for (const { x } of wheels('press', false)) between(x - 0.0375, 26, -0.4, 0.1, 0.03);
  for (const { x } of [...wheels('turbine', false), ...wheels('turbine', true)]) between(x + 0.06, 26, -0.75, -0.14, 0.05);
  // Behind the fan: big ones that straighten the wind and hold the core in the middle of the pipe.
  blades(0.42, 14, along(COWL, 0.42) - 0.01, along(DUCT, 0.42) + 0.005, [0.14, 0.17], [-0.3, -0.2], 0.08, vaneSteel, vanes, 0.5);
  blades(-1.6, 9, along(INNER, -1.6), along(OUTER, -1.6), [0.14, 0.14], [0, 0], 0, vaneSteel, nozzle, 0.5);

  // --- the fan and its nose ------------------------------------------------------------------------------------------------------------------------------------
  const fan = part('fan', [1.55, 0, 0], slowTurn);
  const FAN = WHEELS[0].x;
  kit.turned('x', [[0.62, 0], [0.62, along(HUB, 0.62)], [0.7, along(HUB, 0.7)], [0.95, along(HUB, 0.95)], [0.95, 0]], slowMetal, fan, [0, 0, 0], 48);
  blades(FAN, WHEELS[0].count, along(HUB, FAN) - 0.02, along(DUCT, FAN) - 0.008, [0.26, 0.27], [0.35, 1.08], -0.07, fanBlade, fan);
  const nose = part('nase', [2.0, 0, 0], slowTurn);
  const noseLine = round(slice(HUB, 1.28, 0.951));
  kit.turned('x', [...noseLine].reverse(), black, nose, [0, 0, 0], 48);
  {
    // The white spiral.
    const at: number[] = [];
    const index: number[] = [];
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = 0.4 + t * 4.6;
      const wide = 0.02 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.15));
      for (const d of [-wide / 2, wide / 2]) {
        const x = 1.225 - 0.2 * t + d * 0.8;
        const r = along(noseLine, x) + 0.004;
        at.push(x, r * Math.cos(a + d), r * Math.sin(a + d));
      }
      if (i < n) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    kit.add(g, palette.solid('#F7F7F3', 0.5, 0, { side: 2 }), nose);
  }

  // --- drums with their wheels: amber turns slowly with the fan, copper turns fast ---------------------------------------------------------------------------------
  /** A hollow body that turns, with its red cut face standing still. */
  const drum = (name: string, apart: P3, outline: P2[], material: MeshPhysicalMaterial, turn: IUniform<number>): Group => {
    const group = part(name, apart, turn);
    // Lathe wants the outline the other way round to face outwards.
    kit.turned('x', [...outline, outline[0]].reverse(), material, group, [0, 0, 0], 48);
    const faces = part(name, apart);
    for (const s of [-1, 1]) kit.face(shape(outline.map(([a, r]): Corner => [a, s * r])), cut, faces, 0);
    return group;
  };
  const wheelBlades = (w: Wheel, chord: number, lean: [number, number], bow: number, material: MeshPhysicalMaterial, parent: Object3D): void =>
    blades(w.x, w.count, along(INNER, w.x) - 0.004, along(OUTER, w.x) - 0.006, [chord, chord * 1.05], lean, bow, material, parent);
  const boost = drum('verdichter', [1.05, 0, 0], [...fine(slice(INNER, 0.45, 0.09), 2), [0.09, 0.27], [0.22, 0.285], [0.27, 0.09], [0.3, 0.09], [0.29, 0.3], [0.43, 0.312]], slowDrum, slowTurn);
  for (const w of wheels('press', true)) wheelBlades(w, 0.055, [0.75, 0.95], -0.08, slowBlade, boost);
  const REAR = -0.61;
  const press = drum('verdichter', [0.42, 0, 0], [...fine(slice(INNER, -0.085, REAR), 2), [REAR, 0.19], [-0.45, 0.19], [-0.42, 0.105], [-0.39, 0.105], [-0.4, 0.19], [-0.12, 0.17]], fastDrum, fastTurn);
  for (const w of wheels('press', false)) wheelBlades(w, 0.036, [0.75, 0.95], -0.08, fastBlade, press);
  const HP = wheels('turbine', false)[0].x;
  const hot = drum('turbine', [-0.62, 0, 0], [[HP + 0.03, 0.25], [HP - 0.03, 0.25], [HP - 0.022, 0.2], [HP - 0.045, 0.105], [HP + 0.045, 0.105], [HP + 0.022, 0.2]], fastDrum, fastTurn);
  wheelBlades(wheels('turbine', false)[0], 0.055, [0.55, 0.65], 0.2, hotBlade, hot);
  const LP = wheels('turbine', true);
  const last = LP[LP.length - 1].x;
  const low = drum('niederdruck', [-1.15, 0, 0], [...slice(INNER, LP[0].x + 0.035, last - 0.035), [last - 0.035, 0.24], [-1.325, 0.235], [-1.335, 0.062], [-1.265, 0.062], [-1.275, 0.232], [LP[0].x + 0.035, 0.228]], slowDrum, slowTurn);
  for (const w of LP) wheelBlades(w, 0.06, [0.5, 0.6], 0.2, warmBlade, low);
  // Shafts, one inside the other. Marks show how fast they turn.
  const tube = drum('welle_aussen', [-0.05, -0.78, -0.3], [[-0.1, 0.104], [HP - 0.04, 0.104], [HP - 0.04, 0.084], [-0.1, 0.084]], fastDrum, fastTurn);
  const shaft = part('welle_innen', [0.1, -1.08, -0.45], slowTurn);
  kit.bar('x', 0.056, 2.35, slowMetal, shaft, [-0.375, 0, 0], 28);
  for (const [a, b, r, parent, turnsLeft] of [[0.55, -1.25, 0.0575, shaft, 6], [-0.16, -1.02, 0.1055, tube, 3]] as const) {
    const line = new CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => new Vector3(mix(a, b, i / 79), r * Math.cos((i / 79) * turnsLeft * 2 * Math.PI), r * Math.sin((i / 79) * turnsLeft * 2 * Math.PI))));
    kit.add(new TubeGeometry(line, 160, 0.0055, 5), parent === tube ? wedge(palette.solid('#6B2F16', 0.6), fastTurn) : palette.solid('#8A5A0C', 0.6), parent);
  }

  // --- fire ----------------------------------------------------------------------------------------------------------------------------------------------------------
  const chamber = part('brennkammer', [-0.1, 0, 0.75]);
  const outside: P2[] = [[-0.7, 0.285], [-0.715, 0.315], [-0.76, 0.33], [-0.93, 0.328], [-0.985, 0.312]];
  const inside: P2[] = [[-0.7, 0.235], [-0.715, 0.208], [-0.76, 0.194], [-0.93, 0.2], [-0.985, 0.235]];
  const linerCut = wedge(liner);
  for (const [line, d] of [[outside, 0.009], [inside, -0.009]] as const) {
    kit.turned('x', [...thin(line as P2[], d), line[0] as P2], linerCut, chamber, [0, 0, 0], 48);
    for (const s of [-1, 1]) kit.face(shape(thin(line as P2[], d).map(([a, r]): Corner => [a, s * r])), cut, chamber, 0);
  }
  const NOZZLES = 14;
  const spray = part('duesen', [-0.1, 0.35, 0.85]);
  const placeOf = (i: number): number => ((i + 0.15) / NOZZLES) * 2 * Math.PI; // two of them just behind the cut
  const wedged = wedge(brass);
  /** Bends a mesh into the frame of its group, so that the wedge knows where it is. */
  const settle = (mesh: { updateMatrix(): void; geometry: BufferGeometry; matrix: Matrix4; position: Vector3; quaternion: Quaternion }): void => {
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
  };
  for (let i = 0; i < NOZZLES; i++) {
    const [c, s] = [Math.cos(placeOf(i)), Math.sin(placeOf(i))];
    settle(kit.rod([-0.665, 0.44 * c, 0.44 * s], [-0.665, 0.262 * c, 0.262 * s], 0.011, wedged, spray, 8));
    settle(kit.rod([-0.655, 0.262 * c, 0.262 * s], [-0.705, 0.262 * c, 0.262 * s], 0.018, wedged, spray, 10, 0.026));
  }
  const RINGS = Array.from({ length: 65 }, (_, i): Vector3 => new Vector3(-0.665, 0.44 * Math.cos((i / 64) * 2 * Math.PI), 0.44 * Math.sin((i / 64) * 2 * Math.PI)));
  kit.add(new TubeGeometry(new CatmullRomCurve3(RINGS), 96, 0.014, 8), wedged, spray);

  // --- gearbox and starter in the lower cowl, driven through a thin upright shaft ---------------------------------------------------------------------------------------
  const gears = part('anlasser', [0.75, -0.42, -1.0]);
  kit.box([0.62, 0.13, 0.2], petrol, gears, [0.42, -0.905, 0.07], 0.03);
  kit.bar('x', 0.075, 0.2, orange, gears, [0.81, -0.905, 0.07], 28);
  kit.bar('x', 0.05, 0.05, steel, gears, [0.935, -0.905, 0.07], 24);
  kit.bar('x', 0.055, 0.16, brass, gears, [0.03, -0.9, 0.08], 24);
  const rodTurn = new Group();
  rodTurn.userData.part = 'anlasser';
  gears.add(rodTurn);
  kit.bar('y', 0.014, 0.74, fastMetal, rodTurn, [0, -0.48, 0], 6);
  for (const y of [-0.13, -0.84]) kit.bar('y', 0.03, 0.03, fastMetal, rodTurn, [0, y, 0], 10);
  rodTurn.position.set(-0.03, 0, 0);
  const fuelPipe = new CatmullRomCurve3([[-0.05, -0.9, 0.08], [-0.16, -0.86, 0.09], [-0.24, -0.72, 0.1], [-0.42, -0.5, 0.11], [-0.6, -0.45, 0.09], [-0.665, -0.43, 0.08]].map((p) => new Vector3(...(p as P3))));
  kit.add(new TubeGeometry(fuelPipe, 40, 0.013, 8), brass, spray);

  // --- how it hangs -------------------------------------------------------------------------------------------------------------------------------------------------------
  const pylon = part('aufhaengung', [0, 0.55, 1.15]);
  const TOP = HOOK - HANG - AXIS;
  kit.plate(shape([[0.62, TOP - 0.05, 0.05], [0.62, TOP + 0.05, 0.03], [-1.0, TOP + 0.05, 0.05], [-1.35, 0.52, 0.03], [-1.1, 0.5], [0.3, 0.44], [0.36, 0.8]]), 0.15, petrol, pylon, 0.08, 0.012);
  kit.bar('x', 0.03, 0.55, steel, pylon, [0.86, PUSH - AXIS, 0], 16);
  kit.bar('x', 0.09, 0.03, steelDark, pylon, [1.13, PUSH - AXIS, 0], 28);
  kit.box([0.12, 0.2, 0.1], petrol, pylon, [0.6, TOP + 0.07, 0.04], 0.02);
  const arms = [-0.75, 0.5].map((x) => {
    const arm = kit.piece('aufhaengung', [0, 0.55, 1.15]);
    for (const z of [-0.1, 0.1]) {
      kit.box([0.07, HANG + 0.06, 0.02], steel, arm, [0, -HANG / 2, z], 0.008);
    }
    kit.bar('z', 0.025, 0.28, steelDark, arm, [0, 0, 0], 16);
    kit.bar('z', 0.025, 0.28, steelDark, arm, [0, -HANG, 0], 16);
    return { arm, x };
  });

  kit.lid(cowlNear, [0, 0, -1.1]);
  kit.lid(sleeveNear, [0, 0, -1.1]);
  kit.lid(coreNear, [0, 0, -0.9]);
  kit.bake();

  // --- air: the same amount in every streak. For one that goes through the fire, five go round it ----------------------------------------------------------------------------------
  const HOTS = 36;
  const COLDS = Math.round(HOTS * AIR.round);
  const air = part(null, [0, 0, 0]);
  const streaks = new InstancedMesh(new SphereGeometry(1, 6, 5), palette.solid('#FFFFFF', 0.5, 0, { emissive: '#FFFFFF', emissiveIntensity: 0.12 }), HOTS + COLDS);
  streaks.userData.moves = true;
  streaks.castShadow = false;
  streaks.raycast = () => {};
  streaks.frustumCulled = false;
  streaks.setColorAt(0, new Color());
  air.add(streaks);
  const flames = new InstancedMesh(new ConeGeometry(1, 1, 12, 1).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), flameSkin, NOZZLES);
  flames.userData.moves = true;
  flames.castShadow = false;
  flames.raycast = () => {};
  chamber.add(flames);
  const glows = [-1, 1].map((s) => {
    const g = glow(0.55, '#FF9A2E');
    g.mesh.position.set(-0.84, s * 0.262, -0.03);
    chamber.add(g.mesh);
    return g;
  });

  // --- state ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let jet = new Jet();
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let riding: number | null = null;
  let heard = 0; // seconds for which the lever can still be heard
  let shown = 0; // how clearly the air can be seen
  const seeds = Array.from({ length: HOTS + COLDS }, (_, i) => {
    const cold = i >= HOTS;
    const k = cold ? i - HOTS : i;
    const golden = (k * 0.61803 + (cold ? 0.13 : 0.4)) % 1;
    const share = (k * 0.7549 + 0.21) % 1;
    // Two of three run just behind the cut, above or below the shaft, the others farther back.
    const side = k % 2 ? 1 : -1;
    const lean = k % 3 ? (cold ? 0.3 : 0.16) * golden - (cold ? 0.04 : 0.12) : 0.4 + 1.1 * golden;
    return { cold, start: k / (cold ? COLDS : HOTS), u: 0.04 + 0.92 * share, angle: side > 0 ? lean : Math.PI - lean, all: ((k * 0.3819 + 0.1) % 1) * 2 * Math.PI - Math.PI / 2 };
  });
  const [m, q, p, v] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
  const [ex, size, tint] = [new Vector3(1, 0, 0), new Vector3(), new Color()];
  const [blue, warm, gold] = [new Color('#62B5DF'), new Color('#F08A24'), new Color('#FFD75A')];

  function flow(): void {
    const { rev } = jet;
    const bent = smooth(0.1, 0.9, rev);
    const gather = phases.cut * (1 - phases.apart);
    seeds.forEach((seed, i) => {
      const share = (seed.start + (seed.cold ? jet.cold : jet.hot)) % 1;
      const x = (seed.cold ? COLD : HOT).at(share);
      const place = (at: number): P2 => {
        if (!seed.cold) return [at, hotAt(at, seed.u)];
        const straight: P2 = [at, coldAt(at, seed.u)];
        if (bent === 0) return straight;
        const back = backAt(at, seed.u);
        return [mix(straight[0], back[0], bent), mix(straight[1], back[1], bent)];
      };
      const [a, b] = [place(x + 0.02), place(x - 0.02)];
      // Closed: all around. Cut open: they gather where one can look in.
      const angle = mix(seed.all, seed.angle, gather);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      p.set((a[0] + b[0]) / 2, ((a[1] + b[1]) / 2) * c, ((a[1] + b[1]) / 2) * s);
      // What the reverser throws down runs along the floor.
      const low = p.y < 0.1 - AXIS;
      if (low) p.y = 0.1 - AXIS;
      v.set(b[0] - a[0], low ? 0 : (b[1] - a[1]) * c, (b[1] - a[1]) * s);
      const fast = clamp(v.length() / 0.04, 0.6, 1.6);
      const ends = smooth(0, 0.05, share) * (1 - smooth(0.9, 1, share));
      // Inside the core it is narrow, and the air is squeezed.
      const thick = seed.cold ? 0.012 : mix(0.018, 0.0135, smooth(0.5, 0, x) * (1 - smooth(-1.4, -1.9, x)));
      m.compose(p, q.setFromUnitVectors(ex, v.normalize()), size.set((seed.cold ? 0.085 : 0.06) * fast, thick, thick).multiplyScalar(ends * shown * (seed.cold && x < -0.4 ? 1 + 0.9 * bent : 1)));
      streaks.setMatrixAt(i, m);
      const heat = seed.cold ? 15 : heatAt(x, jet.flame, jet.core);
      tint.copy(blue).lerp(warm, smooth(60, 520, heat)).lerp(gold, smooth(650, 1250, heat));
      streaks.setColorAt(i, tint);
    });
    streaks.visible = shown > 0.01;
    streaks.instanceMatrix.needsUpdate = true;
    streaks.instanceColor!.needsUpdate = true;
  }

  function burn(): void {
    const power = jet.flame * mix(0.75, 1, jet.fuel);
    for (let i = 0; i < NOZZLES; i++) {
      const a = placeOf(i);
      const flicker = 1 + 0.1 * Math.sin(jet.time * 23 + i * 2.1) + 0.06 * Math.sin(jet.time * 41 + i * 1.3);
      m.makeRotationX(a).setPosition(-0.705, 0.262 * Math.cos(a), 0.262 * Math.sin(a));
      m.scale(size.set(0.21 * power * flicker, 0.046 * Math.sqrt(power), 0.046 * Math.sqrt(power)));
      const away = Math.sin(a) < 0 && near.value > 1; // cut off with the near half
      flames.setMatrixAt(i, power > 0.01 && !away ? m : m.makeScale(0, 0, 0));
    }
    flames.instanceMatrix.needsUpdate = true;
    for (const g of glows) g.set(0.75 * power * phases.cut * (1 - phases.apart) * (1 + 0.06 * Math.sin(jet.time * 31)));
    hotBlade.emissiveIntensity = 0.5 * power;
    warmBlade.emissiveIntensity = 0.12 * power;
  }

  const inner = new Vector3();
  function arrange(): void {
    const { shove, rev } = jet;
    near.value = Math.PI * phases.cut * (1 - smooth(0, 0.25, phases.apart));
    slowTurn.value = (jet.turnFan % 1) * 2 * Math.PI;
    fastTurn.value = (jet.turnCore % 1) * 2 * Math.PI;
    const lift = HANG - Math.sqrt(HANG * HANG - shove * shove);
    for (const { group, back, turn } of hung) {
      kit.put(group, shove - back * SLIDE * rev, AXIS + lift, 0);
      if (turn) group.rotation.x = turn.value;
    }
    for (const { arm, x } of arms) kit.put(arm, x, HOOK, 0, Math.asin(shove / HANG));
    for (const door of doors) door.rotation.z = smooth(0.2, 1, rev) * 1.62;
    rodTurn.rotation.y = fastTurn.value;
    const start = 1.145 + shove;
    kit.put(spring, start, PUSH + lift / 2, 0);
    coil.scale.x = 1.63 - start;
    kit.put(needle, DIAL[0], DIAL[1], DIAL[2] - 0.095, -angleOf(shove / 0.07));
    flow();
    burn();
    kit.setPhases(phases);
  }

  const clear = (): void => void (shown = clamp(jet.fan / 0.12));
  arrange();

  /** The engine as it was before the ride. */
  let kept: Jet | null = null;
  const ridePoint = (s: number, out: Vector3): Vector3 => out.set(...rideAt(s).at).add(inner.set(jet.shove, AXIS, 0)).multiplyScalar(SCALE);
  return {
    root,
    home: { direction: [4.4, 2.0, -8], target: [-0.2 * SCALE, 1.62 * SCALE, 0], size: [5.8 * SCALE, 3.9 * SCALE], apartZoom: 0.45, apartShift: [0, 0.55 * SCALE, 0], cutZoom: -0.13, cutShift: [0.1, 0.02, 0] },
    footprint: [3.1 * SCALE, 1.9 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      jet.on = on;
      if (!on) heard = 0;
    },
    input(control, value) {
      if (control === 'schub') {
        if (Math.abs(value - jet.lever) > 0.004) heard = 5;
        jet.lever = clamp(value);
      }
      if (control === 'umkehr' && value === 1) {
        jet.wish = !jet.wish;
        heard = 7;
      }
    },
    value: (control) => (control === 'schub' ? jet.lever : 0),
    step(dt) {
      if (riding !== null) return false;
      heard = Math.max(0, heard - dt);
      if (jet.calm) return false;
      jet.step(dt);
      clear();
      arrange();
      return true;
    },
    setExperiment(on) {
      jet.out = on;
    },
    sound: () => ({ tones: [], hiss: riding === null && heard > 0 ? 0.6 * clamp(heard) * clamp(jet.fan / FULL.fan) ** 1.5 : 0 }),
    pathAt: (s, out) => ridePoint(s, out),
    ride(s) {
      if (s === null) {
        riding = null;
        jet = kept ?? jet;
        kept = null;
        clear();
      } else {
        riding = s;
        kept ??= jet;
        jet = Object.assign(new Jet(), { core: 0.85, fan: 0.65, flame: 1, fuel: 0.7, shove: 0.035, turnFan: s * 5, turnCore: s * 14, cold: s * 2.2, hot: s * 1.3, time: s * 20 });
        shown = 1;
      }
      arrange();
    },
  };
}
