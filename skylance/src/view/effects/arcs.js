/** Jagged little arcs of electricity, drawn with the shared beams. */
import { BEAM } from './beams.js';
import { COLOR } from './styles.js';
import { prefersReducedMotion } from './timing.js';

/** Repeatable noise in -1..1. */
export const jitter = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** Changes a few times a second; arcs take their shape from it. */
export const beat = (time) => Math.floor(time * (prefersReducedMotion() ? 5 : 15));

const STEPS = 5;

/** @param {number} seed another shape for each value */
export function drawArc(beams, ax, ay, az, bx, by, bz, seed, width = 0.05, strength = 1, color = COLOR.volt) {
  const bend = Math.hypot(bx - ax, by - ay, bz - az) * 0.16;
  let [x, y, z] = [ax, ay, az];
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const off = i < STEPS ? bend : 0;
    const nx = ax + (bx - ax) * t + jitter(seed + i * 3.1) * off;
    const ny = ay + (by - ay) * t + jitter(seed + i * 5.7) * off;
    const nz = az + (bz - az) * t + jitter(seed + i * 7.3) * off;
    beams.add(BEAM.GLOW, x, y, z, width, nx, ny, nz, width, color, strength);
    x = nx; y = ny; z = nz;
  }
}
