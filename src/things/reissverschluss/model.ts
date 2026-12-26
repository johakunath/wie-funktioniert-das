import { BoxGeometry, BufferAttribute, BufferGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Path, Quaternion, Shape, Vector2, Vector3, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Kit, type P2 } from '../../engine/kit';
import { mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BASE, HIGH, LOW, TIP, TOOTH, ZIP, beside, seat, step as advance, tape, type Zip } from './motion';

const SCALE = 0.056; // one millimetre in the hall
const FLOOR = 7; // bottom end of the zip above the floor, mm
const SIDES = [1, -1] as const;
/** The slider reaches from here to here, seen from the place where the teeth part. */
const TAIL = -7;
const MOUTH = 14;
/** Half the thickness of a tooth, and where the inside of the slider plates is. */
const THICK = 2.2;
const INSIDE = 2.6;
/** The seam of the jacket begins this far from the edge of the tape. */
const SEAM = 6;
const CLOTH = 30;
/** Play between the teeth: so far they let themselves be pulled apart. */
const GIVE = 0.4;
const START = 36;
/** The tooth we travel with. */
const GUEST = 8;

/** A zip in a piece of jacket, millimetres, seen from the front (-z). The slider runs along y. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = FLOOR * SCALE;
  const jacket = palette.shell('#3C8272', 0.78, 0, { side: 2 });
  const thread = palette.shell('#E9E2CC', 0.8);
  const cloth = palette.solid('#2C3A40', 0.85, 0, { side: 2 });
  const metal = palette.shell('#C5CBCE', 0.28, 0.85);
  const inner = palette.solid('#C5CBCE', 0.3, 0.8);
  const yellow = palette.solid('#F0B429', 0.36, 0, { clearcoat: 0.5 });
  const white = palette.solid('#F1EEE4', 0.36, 0, { clearcoat: 0.5 });
  const plinth = palette.solid('#59646A', 0.7);
  const wood = palette.solid('#B08D62', 0.7);

  // --- stand -------------------------------------------------------------------
  const stand = kit.piece('sockel', [0, -6, 0]);
  kit.box([94, 5, 26], plinth, stand, [0, -4.5, 0], 1);
  kit.box([90, 3, 13], wood, stand, [0, -0.7, 0], 0.8);

  // --- everything that bends with the tape ------------------------------------------
  let part = START;
  let pull = 0;
  /** Point beside the tape. Close to it the cloth turns with the tape, further out it only shifts sideways. */
  const cloths: (() => void)[] = [];
  const point = (side: number, u: number, off: number): P2 => {
    const near = Math.min(off, 8);
    const [x, y] = beside(u, part, near);
    return [side * (x + off - near + pull * (GIVE / 2 + Math.max(0, off - SEAM) * 0.1)), y];
  };
  /** A strip of cloth along the tape. `section` gives one round of points [distance from the edge, z] at length u. */
  const strip = (side: number, from: number, to: number, rows: number, section: (u: number) => P2[], material: MeshPhysicalMaterial, parent: Object3D): void => {
    const wide = section(from).length;
    const g = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array((rows + 1) * wide * 3), 3);
    g.setAttribute('position', position);
    const index: number[] = [];
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < wide - 1; j++) {
        const [a, b, c, d] = [i * wide + j, i * wide + j + 1, (i + 1) * wide + j, (i + 1) * wide + j + 1];
        if (side > 0) index.push(a, b, c, b, d, c);
        else index.push(a, c, b, b, c, d);
      }
    g.setIndex(index);
    const sections = Array.from({ length: rows + 1 }, (_, i) => {
      const u = mix(from, to, i / rows);
      return { u, points: section(u) };
    });
    const lay = (): void => {
      sections.forEach(({ u, points }, i) => points.forEach(([off, z], j) => position.setXYZ(i * wide + j, ...point(side, u, off), z)));
      position.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      g.boundingBox = null;
    };
    lay();
    cloths.push(lay);
    kit.add(g, material, parent).userData.moves = true;
  };
  const ROLL = 18;
  /** Half the thickness of the padded jacket. */
  const puff = (u: number, off: number): number => {
    const roll = Math.abs(Math.sin((Math.PI * u) / ROLL)) ** 0.55;
    const inside = smooth(SEAM + 1.5, SEAM + 9, off);
    const hem = Math.sqrt(Math.max(0, Math.min(1, (ZIP.length + 1.5 - u) / 3)));
    const side = Math.sqrt(Math.max(0, Math.min(1, (SEAM + CLOTH - off) / 4)));
    const edge = Math.sqrt(Math.max(0, Math.min(1, (off - SEAM) / 1)));
    return (1 + 3 * roll * inside) * hem * side * edge;
  };
  const OFFS = [0, 0.15, 0.5, 1, 2, 3.5, 5, 7, 9.5, 13, 18, 23, 26, 28, 29.2, 29.8, 30].map((o) => SEAM + o);

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const at3 = new Vector3();
  const one = new Vector3(1, 1, 1);
  const zAxis = new Vector3(0, 0, 1);
  const instances = (geometry: BufferGeometry, material: MeshPhysicalMaterial, count: number, parent: Group): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.moves = true;
    parent.add(mesh);
    return mesh;
  };
  const tooth = new Shape([...TOOTH.map(([h, w]) => new Vector2(-h, w)), ...[...TOOTH].reverse().map(([h, w]) => new Vector2(-h, -w))]);
  const BEVEL = 0.3;
  const toothForm = new ExtrudeGeometry(tooth, { depth: 2 * (THICK - BEVEL), bevelSize: BEVEL, bevelThickness: BEVEL, bevelOffset: -BEVEL, bevelSegments: 2 }).translate(0, 0, -THICK + BEVEL);
  const STITCHES = 26;

  for (const side of SIDES) {
    const cover = kit.piece('jacke', [side * 36, 0, 0]);
    strip(side, -3, ZIP.length + 1.5, 110, (u) => [...OFFS.map((o): P2 => [o, -puff(u, o)]), ...[...OFFS].reverse().map((o): P2 => [o, 0.7 * puff(u, o)])], jacket, cover);
    const band = kit.piece('band', [side * 24, 0, 0]);
    strip(side, 0, ZIP.length, 90, () => [[0, -0.4], [10, -0.4]], cloth, band);
    strip(side, 0, ZIP.length, 90, () => [[10, 0.4], [0, 0.4]], cloth, band);
    strip(side, 0, ZIP.length, 90, () => Array.from({ length: 11 }, (_, i): P2 => [0.9 * Math.cos((i / 10) * 2 * Math.PI), -0.9 * Math.sin((i / 10) * 2 * Math.PI)]), cloth, band);
    const row = kit.piece('zaehnchen', [side * 13, 0, 0]);
    const teeth = instances(toothForm, side > 0 ? yellow : white, ZIP.teeth, row);
    const seams = [SEAM + 1.6, SEAM + 3].map((off) => ({ off, mesh: instances(new BoxGeometry(0.34, 1.7, 0.3), thread, STITCHES, cover) }));
    cloths.push(() => {
      for (let i = 0; i < ZIP.teeth; i++) {
        const spot = tape(seat(i, side), part);
        turn.setFromAxisAngle(zAxis, side > 0 ? -spot.lean : Math.PI + spot.lean);
        teeth.setMatrixAt(i, matrix.compose(at3.set(side * (spot.x + (pull * GIVE) / 2), spot.y, 0), turn, one));
      }
      teeth.instanceMatrix.needsUpdate = true;
      teeth.boundingSphere = null;
      teeth.boundingBox = null;
      for (const { off, mesh } of seams) {
        for (let i = 0; i < STITCHES; i++) {
          const u = 2 + (i * (ZIP.length - 4)) / (STITCHES - 1);
          turn.setFromAxisAngle(zAxis, -side * tape(u, part).lean);
          mesh.setMatrixAt(i, matrix.compose(at3.set(...point(side, u, off), -puff(u, off) - 0.02), turn, one));
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = null;
        mesh.boundingBox = null;
      }
    });
  }

  // --- ends ------------------------------------------------------------------------
  const box = kit.piece('kaestchen', [0, -4, -26]);
  kit.box([11, 5.4, 5.4], metal, box, [0, 3, 0], 0.7);
  kit.box([7, 0.5, 0.3], steelDark, box, [0, 3, -2.75], 0.1);
  const stops = SIDES.map((side) => {
    const group = kit.piece('endstueck', [side * 13, 6, 0]);
    kit.box([3.6, 2.6, 4], steel, group, [0, 0, 0], 0.5);
    return group;
  });

  // --- slider ------------------------------------------------------------------------
  const wallLine = (off: number): P2[] => Array.from({ length: 43 }, (_, i) => beside(mix(TAIL, MOUTH, i / 42), 0, off));
  const WALL_IN = BASE + 0.35;
  const WALL_OUT = WALL_IN + 1.8;
  const mirrored = (points: P2[]): P2[] => points.map(([x, y]) => [-x, y]);
  const poly = (points: P2[]): Shape => new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const wallShapes = SIDES.map((side) => {
    const points = [...wallLine(WALL_OUT), ...wallLine(WALL_IN).reverse()];
    return poly(side > 0 ? points : mirrored(points));
  });
  const outerLine = wallLine(WALL_OUT + 0.25);
  const [cornerX, cornerY] = outerLine[outerLine.length - 1];
  const plateShape = poly([...outerLine, [cornerX - 2, cornerY + 1.4], [0, cornerY + 3], [2 - cornerX, cornerY + 1.4], ...mirrored(outerLine).reverse()]);
  // The wedge fills what the heads of the teeth leave free between them.
  const free = wallLine(-(TIP + 0.4)).filter(([x]) => x > 0.35);
  const tipY = free[0][1] - 0.5;
  const topY = free[free.length - 1][1] + 1;
  const wedgeShape = poly([[0, tipY], ...free, [free[free.length - 1][0] - 0.6, topY], [0.6 - free[free.length - 1][0], topY], ...mirrored(free).reverse()]);

  const back = kit.piece('schieber', [0, -33, 8]);
  kit.plate(plateShape, 1.6, metal, back, INSIDE + 0.8, 0.45);
  for (const s of wallShapes) kit.plate(s, 1.7, inner, back, INSIDE - 0.85, 0);
  const walls = kit.piece('wand', [0, -9, 0]);
  for (const s of wallShapes) {
    kit.plate(s, 1.7, inner, walls, -INSIDE + 0.85, 0);
    kit.face(s, cut, walls, -INSIDE - 0.03);
  }
  const wedge = kit.piece('keil', [0, -3, 0]);
  kit.plate(wedgeShape, 2 * INSIDE, inner, wedge, 0, 0);
  kit.face(wedgeShape, cut, wedge, -INSIDE - 0.03);
  const front = kit.piece('schieber', [0, 27, -8]);
  kit.plate(plateShape, 1.6, metal, front, -INSIDE - 0.8, 0.45);
  // Bridge that holds the pull tab.
  const EYE_Y = 3;
  const EYE_Z = -6.6;
  for (const y of [EYE_Y - 4.5, EYE_Y + 4.5]) kit.box([3, 1.6, 4], metal, front, [0, y, -5.6], 0.4);
  kit.box([3, 10.6, 1.3], metal, front, [0, EYE_Y, -7.7], 0.5);
  kit.lid(front, [0, 0, -14]);
  const tab = kit.piece('griff', [0, 33, -8]);
  const swing = kit.piece(null, [0, 0, 0], tab);
  const tabShape = shape([[-2.4, 1.8, 1], [2.4, 1.8, 1], [3.8, -8, 2], [3.8, -23, 3], [-3.8, -23, 3], [-3.8, -8, 2]], [[-1.4, 0.6], [1.4, 0.6], [1.4, -1.8], [-1.4, -1.8]]);
  tabShape.holes.push(new Path().absarc(0, -18, 1.7, 0, Math.PI * 2, true) as Path);
  kit.plate(tabShape, 1.3, metal, swing, 0, 0.3);
  kit.lid(tab, [0, 0, -14]);

  kit.bake();

  // --- state ---------------------------------------------------------------------------
  let zip: Zip = { slider: START, joined: START };
  /** How far it was closed before the ride. */
  let kept: Zip | null = null;
  let goal = START;
  let missing = false;
  let wantMissing = false;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  /** Seconds since the last tug, or -1. */
  let tug = -1;
  /** Pull tab: 0 hangs down, 1 points up. */
  let flip = 0;
  let riding = false;

  const arrange = (): void => {
    part = zip.joined;
    for (const lay of cloths) lay();
    stops.forEach((group, i) => {
      const side = SIDES[i];
      const u = ZIP.length - 2;
      const spot = tape(u, part);
      kit.put(group, side * (spot.x + (pull * GIVE) / 2), spot.y, 0, -side * spot.lean);
    });
    for (const group of [back, walls, wedge, front]) kit.put(group, 0, zip.slider, 0);
    kit.put(tab, 0, zip.slider + EYE_Y, EYE_Z);
    // Swings towards the viewer, so it never runs through the slider.
    swing.rotation.x = mix(0.06, Math.PI - 0.35, flip);
    kit.setPhases(phases);
    wedge.visible = !missing;
  };

  const step = (dt: number): boolean => {
    let moves = false;
    if (wantMissing !== missing) {
      // The wedge only fits back in where the teeth part.
      if (wantMissing || Math.abs(zip.slider - zip.joined) < 0.05) {
        missing = wantMissing;
        moves = true;
      } else goal = zip.joined;
    }
    const next = advance(zip, dt, goal, !missing);
    const way = next.slider - zip.slider;
    if (way !== 0 || next.joined !== zip.joined) moves = true;
    zip = next;
    const wanted = way > 4 * dt ? 1 : 0;
    if (Math.abs(flip - wanted) > 0.001) {
      flip = mix(flip, wanted, 1 - Math.exp(-dt * (wanted ? 12 : 6)));
      moves = true;
    } else flip = wanted;
    if (tug >= 0) {
      tug += dt;
      pull = smooth(0, 0.16, tug) * (1 - smooth(0.55, 0.85, tug)) * (1 - 0.18 * Math.sin(tug * 45) * smooth(0.1, 0.2, tug));
      if (tug > 0.9) {
        tug = -1;
        pull = 0;
      }
      moves = true;
    }
    if (moves) arrange();
    return moves;
  };

  arrange();

  const u0 = seat(GUEST, 1);
  /** The slider runs over our tooth and, at the end, back again. */
  const sliderAt = (s: number): number => (s < 0.72 ? mix(u0 - 20, u0 + 9, s / 0.72) : mix(u0 + 9, u0 - 13, (s - 0.72) / 0.28));

  return {
    root,
    home: { direction: [2.6, 1.5, -8], target: [0, 2.1, 0], size: [5.6, 5.5], apartZoom: 0.42, apartShift: [0, 0.15, 0] },
    footprint: [3.2, 1.4],
    setPhases(next: Phases) {
      phases = next;
      kit.setPhases(next);
      wedge.visible = !missing;
    },
    setRunning() {},
    input(control, value) {
      if (control === 'schieber') goal = mix(LOW, HIGH, value);
      if (control === 'zerren' && value > 0 && tug < 0) tug = 0;
    },
    value: (control) => (control === 'schieber' ? (zip.slider - LOW) / (HIGH - LOW) : 0),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      wantMissing = on;
    },
    pathAt(s, out) {
      const spot = tape(u0, sliderAt(s));
      const h = 2.4;
      return out.set(spot.x - h * Math.cos(spot.lean), spot.y + h * Math.sin(spot.lean), -THICK - 0.5).multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      riding = s !== null;
      tug = -1;
      pull = flip = 0;
      if (s === null) {
        if (kept) zip = kept;
        kept = null;
        goal = zip.slider;
        arrange();
        return;
      }
      kept ??= zip;
      missing = wantMissing = false;
      const slider = sliderAt(s);
      zip = { slider, joined: slider };
      flip = s < 0.72 ? 1 : 0;
      arrange();
    },
  };
}
