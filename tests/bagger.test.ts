import { describe, expect, it } from 'vitest';
import { ARM, AXES, BORE, START, STROKE, clash, push, sink, solve, type Axis, type P } from '../src/things/bagger/motion';

const gap = ([ax, ay]: P, [bx, by]: P): number => Math.hypot(bx - ax, by - ay);
const everyPose = (): { boom: number; arm: number; bucket: number }[] => {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const at = (axis: Axis, t: number): number => STROKE[axis][0] + (STROKE[axis][1] - STROKE[axis][0]) * t;
  return steps.flatMap((a) => steps.flatMap((b) => steps.map((c) => ({ boom: at('boom', a), arm: at('arm', b), bucket: at('bucket', c) }))));
};

describe('digger arm', () => {
  it('keeps every cylinder exactly as long as it is extended', () => {
    for (const lengths of everyPose()) {
      const pose = solve(lengths);
      expect(gap(ARM.base, pose.boomPin)).toBeCloseTo(lengths.boom, 6);
      expect(gap(pose.armFoot, pose.armRear)).toBeCloseTo(lengths.arm, 6);
      expect(gap(pose.bucketFoot, pose.joint)).toBeCloseTo(lengths.bucket, 6);
    }
  });
  it('never stretches the rocker or the link of the bucket', () => {
    for (const lengths of everyPose()) {
      const pose = solve(lengths);
      expect(gap(pose.rocker, pose.joint)).toBeCloseTo(ARM.rockerLength, 6);
      expect(gap(pose.lug, pose.joint)).toBeCloseTo(ARM.linkLength, 6);
    }
  });
  it('rises when the lift cylinder extends, comes closer when the arm cylinder extends', () => {
    expect(solve({ ...START, boom: START.boom + 0.05 }).tip[1]).toBeGreaterThan(solve(START).tip[1]);
    expect(solve({ ...START, arm: START.arm + 0.05 }).bucketPin[0]).toBeLessThan(solve(START).bucketPin[0]);
  });
});

describe('oil', () => {
  it('fills exactly the space the piston leaves', () => {
    for (const axis of AXES) {
      const move = push(axis, START, 1, 0.1);
      const { barrel, count } = BORE[axis];
      expect(move.into).toBeCloseTo((move.length - START[axis]) * Math.PI * barrel ** 2 * count, 10);
      expect(move.outOf).toBeLessThan(move.into);
    }
  });
  it('brings the piston back faster than out, because the rod takes up space', () => {
    for (const axis of AXES) expect(START[axis] - push(axis, START, -1, 0.05).length).toBeGreaterThan(push(axis, START, 1, 0.05).length - START[axis]);
  });
  it('stops at the end of the cylinder', () => {
    let lengths = { ...START };
    for (let t = 0; t < 20; t += 0.05) lengths = { ...lengths, boom: push('boom', lengths, 1, 0.05).length };
    expect(lengths.boom).toBe(STROKE.boom[1]);
    expect(push('boom', lengths, 1, 0.05).into).toBe(0);
  });
  it('sinks to the ground and no further when a hose bursts', () => {
    let lengths = { ...START };
    for (let t = 0; t < 40; t += 0.02) lengths = { ...lengths, boom: sink(lengths, 0.02).length };
    expect(lengths.boom).toBeLessThan(START.boom);
    expect(clash(solve(lengths))).toBeLessThan(0.02);
    expect(sink(lengths, 0.02).length).toBeCloseTo(lengths.boom, 6);
  });
});
