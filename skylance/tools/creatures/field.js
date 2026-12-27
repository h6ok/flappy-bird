/**
 * Signed distance fields: shapes are functions (x, y, z) => distance, negative
 * inside. Organic bodies come from joining a few of them softly.
 */
import { clamp, lerp } from '../../src/core/math.js';

export const mix = lerp;

/** Joins two distances; `k` is the width of the fillet in metres. */
export function soft(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
/** Cuts `b` out of `a` with a soft edge. */
export const carve = (a, b, k) => -soft(-a, b, k);
/** What both have in common, with a soft edge. */
export const both = (a, b, k) => -soft(-a, -b, k);

export const ball = (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;

/** Ellipsoid; the distance is a good estimate near the surface. */
export const egg = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const px = (x - cx) / rx;
  const py = (y - cy) / ry;
  const pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Rod between two points with a radius at each. */
export function limb([ax, ay, az], [bx, by, bz], ra, rb) {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const lengthSq = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / lengthSq, 0, 1);
    return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - lerp(ra, rb, t);
  };
}

/** A chain of limbs through [x, y, z, radius], joined softly. */
export function chain(points, k = 0.2) {
  const limbs = points.slice(1).map((b, i) => limb(points[i], b, points[i][3], b[3]));
  return (x, y, z) => limbs.reduce((d, part) => soft(d, part(x, y, z), k), Infinity);
}

/** Joins many shapes at once; those far away cost nothing but their distance. */
export const blend = (k, ...shapes) => (x, y, z) => {
  let d = shapes[0](x, y, z);
  for (let i = 1; i < shapes.length; i++) d = soft(d, shapes[i](x, y, z), k);
  return d;
};

/** The same shape on both sides of x = 0. */
export const mirrored = (shape) => (x, y, z) => shape(Math.abs(x), y, z);

function hash(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise, -1..1. */
export function noise(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (t) => t * t * (3 - 2 * t);
  const [u, v, w] = [ease(x - ix), ease(y - iy), ease(z - iz)];
  const layer = (k) => lerp(
    lerp(hash(ix, iy, k), hash(ix + 1, iy, k), u),
    lerp(hash(ix, iy + 1, k), hash(ix + 1, iy + 1, k), u),
    v,
  );
  return lerp(layer(iz), layer(iz + 1), w) * 2 - 1;
}

export function fbm(x, y, z, octaves = 4) {
  let sum = 0;
  let size = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y, z) * size;
    [x, y, z, size] = [x * 2.03 + 7.1, y * 2.03 + 3.7, z * 2.03 + 1.3, size * 0.5];
  }
  return sum;
}

/** Distance to the nearest of scattered points, and to the border between two of them. */
export function cells(x, y, z) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let first = 9;
  let second = 9;
  for (let k = iz - 1; k <= iz + 1; k++) for (let j = iy - 1; j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
    const d = Math.hypot(i + hash(i, j, k) - x, j + hash(i + 57, j, k) - y, k + hash(i, j + 131, k) - z);
    if (d < first) [first, second] = [d, first];
    else if (d < second) second = d;
  }
  return { near: first, edge: second - first };
}
