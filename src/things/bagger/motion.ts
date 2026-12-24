/**
 * The digger's arm as pure geometry. Input: how far the three hydraulic cylinders are
 * extended (metres, pin to pin). Output: where everything is. Nothing here knows about 3D.
 */
export type P = [number, number];

export const ARM = {
  /** Boom foot and the foot of the lift cylinders, fixed on the machine. */
  foot: [0.72, 1.18] as P,
  base: [1.2, 0.98] as P,
  /** In the boom's own frame: x runs from the foot to the tip. */
  boomPin: [1.42, 0.5] as P,
  boomLength: 3.25,
  armCylinderFoot: [1.7, 0.94] as P,
  /** In the arm's own frame: x runs from the boom tip to the bucket pin. */
  armRear: [-0.46, 0.07] as P,
  armLength: 1.62,
  bucketCylinderFoot: [0.22, 0.35] as P,
  rocker: [1.28, 0.03] as P,
  /** In the bucket's own frame. */
  lug: [0.27, 0.05] as P,
  rockerLength: 0.36,
  linkLength: 0.34,
};

/** Shortest and longest pin-to-pin length of each cylinder. */
export const STROKE = {
  boom: [1.24, 1.8] as P,
  arm: [1.46, 2.2] as P,
  bucket: [1.0, 1.36] as P,
};

/** Inner radius of the barrel and radius of the rod, metres. */
export const BORE = {
  boom: { barrel: 0.0686, rod: 0.0405, count: 2 },
  arm: { barrel: 0.0663, rod: 0.0391, count: 1 },
  bucket: { barrel: 0.0546, rod: 0.0322, count: 1 },
};
export type Axis = keyof typeof STROKE;
export const AXES: Axis[] = ['boom', 'arm', 'bucket'];
export type Lengths = Record<Axis, number>;

export const START: Lengths = { boom: 1.483, arm: 2.05, bucket: 1.2 };

const turn = ([x, y]: P, a: number): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
export const place = (p: P, origin: P, a: number): P => {
  const [x, y] = turn(p, a);
  return [origin[0] + x, origin[1] + y];
};
const angle = ([ax, ay]: P, [bx, by]: P): number => Math.atan2(by - ay, bx - ax);
const distance = ([ax, ay]: P, [bx, by]: P): number => Math.hypot(bx - ax, by - ay);
/** Law of cosines: the angle between sides a and b when the opposite side is c. */
const corner = (a: number, b: number, c: number): number => Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - c * c) / (2 * a * b))));

/** Where two circles meet; `side` +1 is left of the line from a to b. */
export function meet(a: P, ra: number, b: P, rb: number, side: 1 | -1): P {
  const d = distance(a, b);
  const along = (ra * ra - rb * rb + d * d) / (2 * d);
  const across = Math.sqrt(Math.max(0, ra * ra - along * along)) * side;
  const u: P = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  return [a[0] + u[0] * along - u[1] * across, a[1] + u[1] * along + u[0] * across];
}

export interface Pose {
  boom: number;
  arm: number;
  bucket: number;
  boomPin: P;
  tip: P;
  armFoot: P;
  armRear: P;
  bucketFoot: P;
  bucketPin: P;
  rocker: P;
  joint: P;
  lug: P;
}

export function solve(lengths: Lengths): Pose {
  const { foot, base } = ARM;
  // Lift cylinder: triangle boom foot, cylinder foot, pin on the boom.
  const boom = angle(foot, base) + corner(distance(foot, base), Math.hypot(...ARM.boomPin), lengths.boom) - Math.atan2(ARM.boomPin[1], ARM.boomPin[0]);
  const tip = place([ARM.boomLength, 0], foot, boom);
  const armFoot = place(ARM.armCylinderFoot, foot, boom);
  // Arm cylinder: triangle boom tip, cylinder foot on the boom, rear end of the arm.
  const rear = angle(tip, armFoot) - corner(distance(tip, armFoot), Math.hypot(...ARM.armRear), lengths.arm);
  const raw = rear - Math.atan2(ARM.armRear[1], ARM.armRear[0]);
  const arm = Math.atan2(Math.sin(raw), Math.cos(raw));
  // Bucket cylinder: pushes the joint of rocker and link, the link turns the bucket.
  const jointLocal = meet(ARM.bucketCylinderFoot, lengths.bucket, ARM.rocker, ARM.rockerLength, 1);
  const pinLocal: P = [ARM.armLength, 0];
  const lugLocal = meet(jointLocal, ARM.linkLength, pinLocal, Math.hypot(...ARM.lug), 1);
  const bucketLocal = angle(pinLocal, lugLocal) - Math.atan2(ARM.lug[1], ARM.lug[0]);
  const local = (p: P): P => place(p, tip, arm);
  return {
    boom,
    arm,
    bucket: arm + bucketLocal,
    boomPin: place(ARM.boomPin, foot, boom),
    tip,
    armFoot,
    armRear: local(ARM.armRear),
    bucketFoot: local(ARM.bucketCylinderFoot),
    bucketPin: local(pinLocal),
    rocker: local(ARM.rocker),
    joint: local(jointLocal),
    lug: local(lugLocal),
  };
}

/** Outer points of the bucket in its own frame: teeth, belly, back. */
const BUCKET_EDGE: P[] = [[-0.62, -0.76], [-0.42, -0.8], [-0.2, -0.82], [0.12, -0.78], [0.36, -0.64], [0.48, -0.42], [0.46, -0.2]];

/** How far the bucket is inside the ground or the machine itself. 0 means free. */
export function clash(pose: Pose): number {
  let worst = 0;
  for (const point of [...BUCKET_EDGE.map((p) => place(p, pose.bucketPin, pose.bucket)), pose.bucketPin, pose.joint]) {
    const [x, y] = point;
    worst = Math.max(worst, 0.02 - y);
    // Tracks in front, cab and deck above them.
    if (y < 0.95) worst = Math.max(worst, Math.min(1.62 - x, 0.95 - y));
    else worst = Math.max(worst, 1.42 - x);
  }
  return worst;
}

const area = (axis: Axis, extending: boolean): number => {
  const { barrel, rod, count } = BORE[axis];
  // Going out, the oil pushes on the whole piston. Coming back, the rod is in the way.
  return Math.PI * (barrel ** 2 - (extending ? 0 : rod ** 2)) * count;
};

/** Oil per second at full lever, m³/s. Chosen so that lifting the arm takes about four seconds. */
export const FLOW: Record<Axis, number> = { boom: 0.0044, arm: 0.0032, bucket: 0.0016 };

export interface Move {
  length: number;
  /** Oil that went into the pushing side and out of the other side, m³. */
  into: number;
  outOf: number;
}

/** Let the pump push for dt seconds. `lever` is -1 to 1, positive extends the cylinder. */
export function push(axis: Axis, lengths: Lengths, lever: number, dt: number): Move {
  const extending = lever > 0;
  const speed = (FLOW[axis] * lever) / area(axis, extending);
  const [min, max] = STROKE[axis];
  const length = Math.min(max, Math.max(min, lengths[axis] + speed * dt));
  const travel = length - lengths[axis];
  if (travel === 0) return { length, into: 0, outOf: 0 };
  const before = clash(solve(lengths));
  const after = clash(solve({ ...lengths, [axis]: length }));
  if (after > 0 && after > before) return { length: lengths[axis], into: 0, outOf: 0 };
  return { length, into: Math.abs(travel) * area(axis, extending), outOf: Math.abs(travel) * area(axis, !extending) };
}

/** Without pressure the weight pushes the oil out through the hole: the arm sinks. */
export function sink(lengths: Lengths, dt: number): Move {
  return push('boom', lengths, -0.34, dt);
}
