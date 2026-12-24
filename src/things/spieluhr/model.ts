import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, TubeGeometry, Vector3, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { line, shape, Track, type Corner, type Kit, type P3 } from '../../engine/kit';
import { clamp, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BARREL, COMB, DRUM, GEAR, LIFT, PIN, PINION, PINS, RIDER, SMALL, TINES, TIPS, TUNES, WHEEL, barrelOf, calm, coil, fanOf, fresh, hertz, leaded, lengthOf, pluck, shaftOf, spot, step as advance, tineX, tip, wind, wound, type Box } from './motion';

const SCALE = 0.032; // one millimetre in the hall
/** Drum: runs from side to side, a little behind the middle. */
const [AY, AZ] = [30, 12];
const DX = 13;
/** Barrel with the spring: its axis points to the viewer. */
const BX = -38;
const TIP_Z = AZ - TIPS;
/** The big wheel at the left end of the drum. */
const GEAR_X = DX + 31.5;
const FAN_X = 51;
const SHAFT_Z = AZ - GEAR.r - SMALL.r;
const WORM_Z = SHAFT_Z - WHEEL.r - 2;
/** Here the box is cut. */
const CUT_Z = -40;
const [W, D0, D1, H] = [67, -46, 36, 54];

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut } = palette;
  root.scale.setScalar(SCALE);
  const wood = palette.shell('#A9713F', 0.55, 0, { clearcoat: 0.5 });
  const light = palette.shell('#E3BE86', 0.55, 0, { clearcoat: 0.5 });
  const brass = palette.solid('#D3A74A', 0.3, 0.75);
  const plate = palette.solid('#B98F3C', 0.42, 0.6);
  const cover = palette.shell('#D3A74A', 0.32, 0.7);
  const blue = palette.solid('#5E7FA8', 0.3, 0.6, { side: 2 });
  const lead = palette.solid('#6C7478', 0.7, 0.2);
  const tongue = palette.solid('#D7DDE0', 0.22, 0.8);
  const wing = palette.solid('#3F8F86', 0.45, 0.1, { side: 2, clearcoat: 0.4 });
  const pinSteel = palette.solid('#FFFFFF', 0.35, 0.3);

  const cog = (n: number, r: number, tall: number): Corner[] => Array.from({ length: n * 6 }, (_, i): Corner => {
    const a = (i / (n * 6)) * 2 * Math.PI;
    const q = r + tall * (smooth(0.15, 0.85, 0.5 - 0.5 * Math.cos((i / 6) * 2 * Math.PI)) * 2 - 1);
    return [q * Math.sin(a), q * Math.cos(a)];
  });
  const ringOf = (r: number, n = 40, x = 0, y = 0): Corner[] => Array.from({ length: n }, (_, i): Corner => [x + r * Math.cos((-i / n) * 2 * Math.PI), y + r * Math.sin((-i / n) * 2 * Math.PI)]);
  const holes = (n: number, at: number, r: number): Corner[][] => Array.from({ length: n }, (_, i) => ringOf(r, 18, at * Math.cos((i / n) * 2 * Math.PI), at * Math.sin((i / n) * 2 * Math.PI)));
  /** A flat part whose axis runs along z, or along x when `side` is set. */
  const flat = (outline: Corner[], deep: number, material: MeshPhysicalMaterial, parent: Group, at: P3, side = false, ...gaps: Corner[][]): void => {
    const g = new ExtrudeGeometry(shape(outline, ...gaps), { depth: deep, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -deep / 2);
    kit.add(side ? g.rotateY(Math.PI / 2) : g, material, parent, at);
  };

  // --- wooden box ----------------------------------------------------------------------------------------------------------------
  const A_BOX: P3 = [0, -14, 12];
  const box = kit.piece('kasten', A_BOX);
  kit.box([2 * W, 4, D1 - CUT_Z], wood, box, [0, 5, (D1 + CUT_Z) / 2], 0);
  kit.box([2 * W, H - 7, 5], wood, box, [0, (H + 7) / 2, D1 - 2.5], 0);
  for (const s of [-1, 1]) {
    kit.box([5, H - 7, D1 - 5 - CUT_Z], wood, box, [s * (W - 2.5), (H + 7) / 2, (D1 - 5 + CUT_Z) / 2], 0);
    for (const z of [-32, 24]) kit.bar('y', 4, 3, steelDark, box, [s * 56, 1.5, z], 24);
  }
  kit.face(shape([[-W, 3], [W, 3], [W, H], [W - 5, H], [W - 5, 7], [-W + 5, 7], [-W + 5, H], [-W, H]]), cut, box, CUT_Z - 0.05);
  const front = kit.piece('kasten', [30, -14, -62]);
  const wallHole = ringOf(3.4, 28, BX, AY);
  flat([[-W, 3], [W, 3], [W, H], [-W, H]], 6, wood, front, [0, 0, (D0 + CUT_Z) / 2], false, wallHole);
  // Inlay of lighter wood: a frame and a star.
  const frame = (d: number): Corner[] => [[-W + d, 3 + d], [W - d, 3 + d], [W - d, H - d], [-W + d, H - d]];
  flat(frame(4), 0.5, light, front, [0, 0, D0], false, [...frame(5.2)].reverse());
  const star = Array.from({ length: 16 }, (_, i): Corner => {
    const [a, r] = [(i / 16) * 2 * Math.PI, i % 2 ? 4.4 : i % 4 ? 8.5 : 13];
    return [14 + r * Math.sin(a), 28.5 + r * Math.cos(a)];
  });
  flat(star, 0.6, light, front, [0, 0, D0]);
  kit.lid(front, [0, 0, -40]);
  const top = kit.piece('deckel', [0, 74, 0]);
  kit.box([2 * W + 3, 5, D1 - D0 + 3], wood, top, [0, H + 2.5, (D0 + D1) / 2], 1);
  kit.box([2 * W - 20, 0.5, D1 - D0 - 18], light, top, [0, H + 5.05, (D0 + D1) / 2], 0);
  kit.box([2 * W - 23, 0.6, D1 - D0 - 21], wood, top, [0, H + 5.1, (D0 + D1) / 2], 0);
  kit.lid(top, [0, 34, 0]);

  // --- bed plate with bearings ------------------------------------------------------------------------------------------------------------
  const bed = kit.piece('grundplatte', [0, 0, 0]);
  kit.box([118, 3, 66], plate, bed, [0, 8.5, -3], 1.2);
  for (const x of [-55, 55]) for (const z of [-32, 26]) kit.bar('y', 2.2, 1.2, steel, bed, [x, 10.6, z], 20);
  const bracket = (x: number, z0: number, z1: number, high: number): void => {
    flat([[-z1, 10], [-z0, 10], [-z0, high - 3], [-z0 - 3, high], [-z1 + 3, high], [-z1, high - 3]], 2, brass, bed, [x, 0, 0], true);
  };
  bracket(BX + 12, AZ - 6, AZ + 6, AY + 5);
  bracket(GEAR_X + 4, SHAFT_Z - 5, AZ + 6, AY + 5);
  bracket(FAN_X + 5.5, SHAFT_Z - 5, SHAFT_Z + 5, AY + 5);
  // Bearing of the wing: an arm above and a cup below.
  kit.box([4, 28, 3], brass, bed, [FAN_X, 24, WORM_Z - 7], 0.5);
  kit.box([4, 3, 9], brass, bed, [FAN_X, 38.2, WORM_Z - 3.6], 0.5);
  kit.bar('y', 2.4, 4, brass, bed, [FAN_X, 12, WORM_Z], 20);
  // The barrel stands in a cradle.
  kit.box([20, 5, 4], brass, bed, [BX, 11.5, 2.5], 0.5);
  kit.box([7, 22, 3], brass, bed, [BX, 21, 3.2], 0.5);

  // --- key, ratchet, barrel with the spring ---------------------------------------------------------------------------------------------------
  const A_KEY: P3 = [-10, 0, -42];
  const key = kit.piece('schluessel', A_KEY);
  kit.bar('z', 1.7, 58, chrome, key, [0, 0, -28.5], 20);
  kit.bar('z', 3, 9, chrome, key, [0, 0, -53], 24);
  const hub = kit.piece('feder', [-20, 0, -24]);
  kit.bar('z', 2.9, 9.6, steelDark, hub, [0, 0, -6.5], 28);
  flat([...Array.from({ length: 21 }, (_, i): Corner => [6.5 + 6 * Math.cos(-2.4 + (i / 20) * 4.8), 6 * Math.sin(-2.4 + (i / 20) * 4.8)]), ...Array.from({ length: 21 }, (_, i): Corner => [-6.5 - 6 * Math.cos(-2.4 + (i / 20) * 4.8), -6 * Math.sin(-2.4 + (i / 20) * 4.8)])], 2, chrome, key, [0, 0, -58], false, ringOf(3, 20, 7.5, 0), ringOf(3, 20, -7.5, 0));
  const ratchet = kit.piece('sperrrad', [-6, 0, -36]);
  const saw = Array.from({ length: 24 }, (_, i): Corner => {
    const [a, r] = [(Math.floor(i / 2) / 12) * 2 * Math.PI + (i % 2 ? 0.03 : 0), i % 2 ? 7.4 : 5.6];
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  flat(saw, 2, steelDark, ratchet, [0, 0, 0]);
  const pawl = kit.piece('sperrrad', [-6, 0, -36]);
  flat([[-1.5, -1.4], [1.5, -1.4], [1.2, 6], [-0.4, 8.5], [-1.5, 6]], 2, blue, pawl, [0, 0, 0]);
  kit.bar('z', 1, 4, steel, pawl, [0, 0, 0], 14);
  kit.box([5, 7, 3], brass, bed, [BX - 11.5, 13, -33], 0.4);

  const A_BARREL: P3 = [-16, 0, -14];
  const barrel = kit.piece('federhaus', A_BARREL);
  flat(ringOf(BARREL.r - 0.8, 72), 11.5, brass, barrel, [0, 0, -6.2], false, ringOf(BARREL.r - 1.8, 72).reverse());
  flat(ringOf(BARREL.r - 0.8, 72), 1, plate, barrel, [0, 0, -0.6]);
  for (let i = 0; i < BARREL.teeth; i++) {
    const a = ((i + 0.5) / BARREL.teeth) * 2 * Math.PI;
    kit.box([3, 1.5, 2.4], brass, barrel, [BARREL.r * Math.cos(a), BARREL.r * Math.sin(a), 0.6], 0.3, [0, 0, a]);
  }
  flat(ringOf(BARREL.r + 1.4, 72), 1, brass, barrel, [0, 0, -1.1], false, ringOf(BARREL.r - 1, 72).reverse());
  kit.face(shape(ringOf(BARREL.r - 0.8, 72), ringOf(BARREL.r - 1.8, 72).reverse()), cut, barrel, -12);
  const lidGroup = kit.piece('federhaus', [-24, 0, -30]);
  flat(ringOf(BARREL.r - 0.8, 72), 1, cover, lidGroup, [0, 0, -12.6], false, ringOf(3.4, 28).reverse());
  for (const h of holes(4, 10, 1)) flat(h, 0.6, palette.black, lidGroup, [0, 0, -13.1]);
  kit.lid(lidGroup, [0, 0, -30]);
  const spring = kit.piece('feder', [-20, 0, -24]);
  const POINTS = 240;
  const ribbon = new BufferGeometry();
  ribbon.setAttribute('position', new BufferAttribute(new Float32Array((POINTS + 1) * 8 * 3), 3));
  {
    const index: number[] = [];
    for (let i = 0; i < POINTS; i++) for (let side = 0; side < 4; side++) {
      const [a, b] = [i * 8 + side * 2, i * 8 + side * 2 + 1];
      index.push(a, b, a + 8, b, b + 8, a + 8);
    }
    ribbon.setIndex(index);
  }
  kit.add(ribbon, blue, spring).userData.moves = true;
  const wrap = (): void => {
    const at = ribbon.getAttribute('position') as BufferAttribute;
    coil(wound(now), POINTS).forEach(({ r, turn }, i) => {
      const a = (now.key + turn) * 2 * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const ring: P3[] = [[r - 0.24, 0, -11], [r - 0.24, 0, -2], [r + 0.24, 0, -2], [r + 0.24, 0, -11]];
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % 4];
        at.setXYZ(i * 8 + k * 2, p[0] * c, p[0] * s, p[2]);
        at.setXYZ(i * 8 + k * 2 + 1, q[0] * c, q[0] * s, q[2]);
      });
    });
    at.needsUpdate = true;
    ribbon.computeVertexNormals();
  };

  // --- drum with its wheels ------------------------------------------------------------------------------------------------------------------------
  const A_DRUM: P3 = [0, 34, 16];
  const [L0, L1] = [-29, 29];
  const drum = kit.piece('walze', A_DRUM);
  kit.bar('x', DRUM, L1 - L0, brass, drum, [0, 0, 0], 72);
  for (const x of [L0, L1]) kit.bar('x', DRUM + 0.15, 0.8, plate, drum, [x, 0, 0], 72);
  const axle = kit.piece('antrieb', [0, 34, 16]);
  kit.bar('x', 1.6, 78, steel, axle, [0.5, 0, 0], 20);
  flat(cog(PINION.teeth, PINION.r, 0.9), 5, steelDark, axle, [BX + BARREL.r - DX, 0, 0], true, ...holes(4, 6.4, 2.4));
  flat(cog(GEAR.teeth, GEAR.r, 0.5), 3, brass, axle, [GEAR_X - DX, 0, 0], true, ...holes(5, 8, 2.8));
  const pins = kit.piece('stift', A_DRUM);

  const small = kit.piece('getriebe', [26, 6, -8]);
  flat(cog(SMALL.teeth, SMALL.r, 0.5), 4, steelDark, small, [GEAR_X, 0, 0], true);
  kit.bar('x', 0.9, 16, steel, small, [FAN_X - 1, 0, 0], 14);
  flat(cog(WHEEL.teeth, WHEEL.r, 0.45), 2, brass, small, [FAN_X, 0, 0], true, ...holes(5, 4.6, 1.5));

  const worm = kit.piece('schnecke', [26, 16, -26]);
  kit.bar('y', 0.75, 40, steel, worm, [0, 32 - AY, 0], 14);
  kit.bar('y', 1.3, 14, steelDark, worm, [0, 0, 0], 18);
  const helix = new CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => {
    const t = (i / 96 - 0.5) * 8;
    return new Vector3(1.65 * Math.cos(t * 2 * Math.PI), t * ((2 * Math.PI * WHEEL.r) / WHEEL.teeth), 1.65 * Math.sin(t * 2 * Math.PI));
  }));
  kit.add(new TubeGeometry(helix, 200, 0.42, 6), steel, worm);
  const fan = kit.piece('windfluegel', [26, 30, -26]);
  kit.bar('y', 1.6, 7, steelDark, fan, [0, 0, 0], 18);
  for (const s of [-1, 1]) kit.box([7, 7, 0.5], wing, fan, [s * 4.6, 0, 0], 0.2);
  const haze = palette.solid('#3F8F86', 0.6, 0, { transparent: true, opacity: 0, depthWrite: false, side: 2 });
  const swirl = kit.add(new CylinderGeometry(8.1, 8.1, 7, 36, 1, true), haze, fan);
  swirl.userData.moves = true;
  swirl.castShadow = swirl.receiveShadow = false;

  // --- comb --------------------------------------------------------------------------------------------------------------------------------------------------
  const A_COMB: P3 = [4, 12, -24];
  const comb = kit.piece('kamm', A_COMB);
  const root0 = (i: number): number => TIP_Z - lengthOf(i);
  const BACK = -38;
  const teeth = COMB.flatMap((_, i): Corner[] => {
    const x = DX + tineX(i);
    return [[x + 1.25, root0(i) + 0.2], [x - 1.25, root0(i) + 0.2], [x - 1.25, root0(i) - 1.5], [x - 1.75, root0(Math.min(TINES - 1, i + 1)) - 1.5]];
  });
  const left = DX + tineX(0) + 3;
  const right = DX + tineX(TINES - 1) - 3;
  const outline: Corner[] = [[left, root0(0) - 1.5], ...teeth, [right, root0(TINES - 1) - 1.5], [right, BACK], [left, BACK]];
  // Drawn in x and z, then laid flat.
  const lay = (points: Corner[], y: number, thick: number, material: MeshPhysicalMaterial): void => {
    kit.add(new ExtrudeGeometry(shape(points.map(([x, z]): Corner => [x, -z])), { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2), material, comb, [0, y, 0]);
  };
  lay(outline, AY - 1.4, 1.4, tongue);
  const under: Corner[] = [[left - 0.4, root0(0) - 3], [right + 0.4, root0(TINES - 1) - 4], [right + 0.4, BACK + 0.4], [left - 0.4, BACK + 0.4]];
  lay(under, 10, AY - 11.4, plate);
  for (const [x, z] of [[left - 6, -33.5], [DX, -33.5], [right + 6, -33.5]]) {
    kit.bar('y', 2.6, 1.6, steelDark, comb, [x, AY + 0.8, z], 24);
    kit.box([4, 0.4, 0.7], palette.black, comb, [x, AY + 1.65, z], 0);
  }

  kit.bake();

  // --- rows of equal parts --------------------------------------------------------------------------------------------------------------------------------------
  const row = (geometry: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Object3D): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  const m = new Matrix4();
  const spikes = row(new CylinderGeometry(0.28, 0.42, PIN + 0.6, 8).translate(0, DRUM + PIN / 2 - 0.3, 0), pinSteel, PINS.length, pins);
  PINS.forEach((p, i) => {
    // y of the pin turns to the front (-z), then back by the angle of its note.
    const place = tineX(p.tine) + (1 - p.song);
    spikes.setMatrixAt(i, m.makeRotationX(-Math.PI / 2 - p.angle).setPosition(place, 0, 0));
  });
  const [active, idle] = [new Color('#FF8A1F'), new Color('#8E9AA0')];
  const paint = (song: number): void => {
    PINS.forEach((p, i) => spikes.setColorAt(i, p.song === song ? active : idle));
    spikes.instanceColor!.needsUpdate = true;
  };
  paint(0);
  const tongues = kit.piece('zunge', A_COMB);
  // One tongue of the length 1, pointed at its tip.
  const single = new ExtrudeGeometry(shape([[-1.25, 0], [1.25, 0], [1.25, -0.72], [0.42, -0.86], [0.42, -1], [-0.42, -1], [-0.42, -0.86], [-1.25, -0.72]]), { depth: 0.9, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.9, 0);
  const tines = row(single, tongue, TINES, tongues);
  const heavy = COMB.flatMap((_, i) => (leaded(i) ? [i] : []));
  const drops = row(new BoxGeometry(2.3, 3.4, 5).translate(0, -2.6, 0), lead, heavy.length, tongues);

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let now: Box = fresh();
  let on = false;
  let song = 0;
  let bare = false;
  let riding: number | null = null;
  /** Turning the key by itself when the spring is empty. */
  let help = 0;
  let coiled = NaN;
  let painted = 0;

  const arrange = (): void => {
    const { phase, key: turns } = now;
    const shift = now.shift - 1;
    const about = (piece: Group, x: number, y: number, z: number, a: number): void => {
      kit.put(piece, x, y, z);
      piece.rotation.set(a, 0, 0);
    };
    about(drum, DX + shift, AY, AZ, phase);
    about(pins, DX + shift, AY, AZ, phase);
    about(axle, DX + shift, AY, AZ, phase);
    about(small, 0, AY, SHAFT_Z, -shaftOf(phase) + Math.PI / SMALL.teeth);
    kit.put(worm, FAN_X, AY, WORM_Z);
    worm.rotation.set(0, fanOf(phase) % (2 * Math.PI), 0);
    const gone = smooth(0, 1, now.loose);
    kit.put(fan, FAN_X, 46 + 8 * gone, WORM_Z);
    fan.rotation.set(0, fanOf(phase) % (2 * Math.PI), 0);
    fan.scale.setScalar(Math.max(0.001, 1 - gone));
    fan.visible = gone < 0.98;
    haze.opacity = 0.32 * clamp(now.speed);
    const barrelTurn = barrelOf(phase);
    kit.put(barrel, BX, AY, 0, barrelTurn);
    kit.put(lidGroup, BX, AY, 0, barrelTurn);
    kit.put(spring, BX, AY, 0);
    kit.put(hub, BX, AY, 0, turns * 2 * Math.PI);
    kit.put(key, BX, AY, 0, turns * 2 * Math.PI);
    kit.put(ratchet, BX, AY, -33, turns * 2 * Math.PI);
    // The pawl climbs over the teeth and falls into the next gap.
    kit.put(pawl, BX - 10.5, AY - 9, -33, -0.95 + 0.16 * ((((turns * 12) % 1) + 1) % 1));
    if (coiled !== wound(now) + turns * 10) {
      coiled = wound(now) + turns * 10;
      wrap();
    }
    if (painted !== Math.round(now.shift)) paint((painted = Math.round(now.shift)));
    now.tines.forEach((t, i) => {
      const long = lengthOf(i);
      const a = -Math.asin(clamp(tip(t, i) / long, -1, 1));
      m.makeRotationX(a).setPosition(DX + tineX(i), AY, TIP_Z - long);
      const drop = heavy.indexOf(i);
      if (drop >= 0) drops.setMatrixAt(drop, m.clone().multiply(new Matrix4().makeTranslation(0, 0, long * 0.74)));
      tines.setMatrixAt(i, m.multiply(new Matrix4().makeScale(1, 1, long)));
    });
    tines.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
    kit.setPhases(phases);
  };
  const step = (dt: number): boolean => {
    if (riding !== null) return false;
    if (help > 0) {
      const by = Math.min(help, dt * 0.9);
      help -= by;
      now = wind(now, now.key + by);
    } else if (calm(now, on, song, bare)) return false;
    now = advance(now, dt, on, song, bare);
    arrange();
    return true;
  };
  const start = (): void => {
    if (wound(now) < 0.25) help = 0.8;
  };

  // --- ride: the force of the hand, from the key to the tone --------------------------------------------------------------------------------------------------------------
  const track = new Track();
  type Way = (s: number, out: Vector3) => Vector3;
  const along = (points: P3[]): Way => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    return (s, out) => curve.getPointAt(clamp(s), out);
  };
  const free = (f: (s: number) => P3): Way => (s, out) => out.set(...f(s));
  const RELEASE = RIDER.angle + Math.asin(LIFT / (DRUM + PIN));
  const START = RELEASE - 1.9;
  const riderX = DX + tineX(RIDER.tine);
  /** Turn of the drum while the ride is at `t`. */
  const phaseAt = (t: number): number => START + (t < 0.42 ? 0 : t < 0.8 ? ((t - 0.42) / 0.38) * (RELEASE - START) : RELEASE - START + 0.004 + (t - 0.8) * 0.6);
  const keyAt = (t: number): number => 0.75 * smooth(0, 0.14, t);
  const spiral = (s: number): P3 => {
    const i = Math.round(s * POINTS);
    const c = coil(1 + 0.75, POINTS)[clamp(i, 0, POINTS)];
    const a = (0.75 + c.turn) * 2 * Math.PI;
    return [BX + c.r * Math.cos(a), AY + c.r * Math.sin(a), -11.5];
  };
  const pinAt = (t: number): P3 => {
    const [y, z] = spot(phaseAt(t) - RIDER.angle, DRUM + PIN + 0.8);
    return [riderX, AY + y, AZ + z];
  };
  track.run(0.14, free((s) => {
    const [a, r] = [keyAt(0.14 * s) * 2 * Math.PI, 9 * (1 - smooth(0.75, 1, s))];
    return [BX + r * Math.cos(a), AY + r * Math.sin(a), -60];
  }))
    .run(0.2, line([BX, AY, -60], [BX + 3, AY, -11.5]))
    .run(0.38, free(spiral))
    .run(0.46, along([spiral(1), [BX + BARREL.r, AY + 6, -2], [BX + BARREL.r, AY + 2, 2], [BX + BARREL.r + 4, AY, AZ], [DX - 20, AY - 8, AZ], pinAt(0.46)]))
    .run(0.8, free((s) => pinAt(0.46 + 0.34 * s)))
    .run(0.88, along([pinAt(0.8), [riderX, AY + 1.6, TIP_Z - 4], [riderX, AY + 1.2, TIP_Z - lengthOf(RIDER.tine)], [riderX, AY, -30]]))
    .run(0.94, along([[riderX, AY, -30], [riderX, 18, -34], [riderX, 9, -36], [riderX + 8, 5, -38]]))
    .run(1, along([[riderX + 8, 5, -38], [riderX + 14, 12, -52], [riderX + 20, 34, -66], [riderX + 24, 60, -70]]));

  arrange();
  return {
    root,
    home: { direction: [-1.3, 4.6, -8], target: [0, 29 * SCALE, 0], size: [170 * SCALE, 84 * SCALE], apartZoom: 0.95, apartShift: [0, 14 * SCALE, -0.3] },
    footprint: [72 * SCALE, 46 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      on = next;
      if (on) start();
    },
    input(control, value) {
      if (control === 'aufziehen' && Number.isFinite(value)) {
        help = 0;
        now = wind(now, value);
      }
      if (control === 'lied') song = Math.round(clamp(value) * (TUNES - 1));
      arrange();
    },
    value: (control) => (control === 'aufziehen' ? now.key : control === 'lied' ? song / (TUNES - 1) : 0),
    step,
    setExperiment(next) {
      bare = next;
      if (next && on) start();
    },
    tap(part, object, index = 0) {
      if (part !== 'zunge' || riding !== null || object !== tines) return false;
      now = pluck(now, index);
      // Somebody who only looks also wants to hear its name.
      return on;
    },
    musical: true,
    sound: () => ({
      tones: [],
      hiss: 0,
      knock: { count: Math.floor(now.key * 12), hz: 2900, power: riding === null ? 0.16 : 0 },
      tongues: now.tines.map((t, i) => ({ hz: hertz(COMB[i]), count: t.count, power: 0.9, level: riding === null ? t.level : 0 })),
    }),
    pathAt: (t, v) => track.at(t, v).multiplyScalar(SCALE).add(root.position),
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        now = { ...fresh(), song, shift: song };
        arrange();
        return;
      }
      riding = t;
      help = 0;
      const phase = phaseAt(t);
      const freed = t >= 0.8;
      now = {
        ...fresh(), phase, key: keyAt(t),
        tines: fresh().tines.map((r, i) => (i === RIDER.tine && freed ? { ...r, since: (t - 0.8) * 9, level: 1 } : r)),
      };
      const rel = phase - RIDER.angle;
      if (!freed && rel > 0) now.tines[RIDER.tine].lift = (DRUM + PIN) * Math.sin(Math.min(rel, RELEASE - RIDER.angle));
      arrange();
    },
  };
}
