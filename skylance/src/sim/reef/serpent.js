/**
 * The body of a sea serpent as a string of points. All of it is measured from
 * the ship: x, y and `ahead` along the course. Swimming, the body follows the
 * way the head took; rearing up, it is laid out anew each step.
 */
import { clamp, smoothstep } from '../../core/math.js';

export const SEGMENTS = 46;
export const SPACING = 4.2;
/** The first point of the spine is this far behind the head. */
export const NECK = 4;
/** Points of the spine that carry the heart lights: in the coils these are above the water. */
export const HEARTS = [8, 22, 29];
export const LENGTH = NECK + (SEGMENTS - 1) * SPACING;

/** Radius of the body, `u` 0 at the neck .. 1 at the tail. */
export const girth = (u) => 2.3 + 2.1 * smoothstep(0, 0.2, u) - 1.2 * smoothstep(0.3, 0.75, u) - 2.6 * smoothstep(0.6, 1, u);

const STRIDE = 4; // x, y, ahead, length so far
const PER_KEY = 8;

/** @typedef {{ data: Float64Array, count: number, length: number }} Track */

/** @param {number} keys how many it can hold @returns {Track} */
export const createTrack = (keys) => ({ data: new Float64Array(((keys - 1) * PER_KEY + 1) * STRIDE), count: 0, length: 0 });

/** A smooth curve through `keys` ([x, y, ahead], in swimming order), written to `track`. */
export function layTrack(track, keys, count = keys.length) {
  const { data } = track;
  let n = 0;
  for (let i = 0; i < count - 1; i++) {
    const a = keys[Math.max(0, i - 1)];
    const b = keys[i];
    const c = keys[i + 1];
    const d = keys[Math.min(count - 1, i + 2)];
    for (let j = i ? 1 : 0; j <= PER_KEY; j++) {
      const t = j / PER_KEY;
      const o = n * STRIDE;
      for (let k = 0; k < 3; k++) {
        data[o + k] = b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      }
      data[o + 3] = n ? data[o - 1] + Math.hypot(data[o] - data[o - 4], data[o + 1] - data[o - 3], data[o + 2] - data[o - 2]) : 0;
      n += 1;
    }
  }
  track.count = n;
  track.length = data[(n - 1) * STRIDE + 3];
  return track;
}

/** How far along a track one of its keys lies. */
export const keyAt = ({ data }, key) => data[key * PER_KEY * STRIDE + 3];

/** The point `s` metres along; the ends run on in a straight line. */
export function trackAt({ data, count }, s, out) {
  let low = 0;
  let high = count - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (data[middle * STRIDE + 3] <= s) low = middle;
    else high = middle - 1;
  }
  const a = low * STRIDE;
  const b = a + STRIDE;
  const t = (s - data[a + 3]) / (data[b + 3] - data[a + 3] || 1);
  out.x = data[a] + (data[b] - data[a]) * t;
  out.y = data[a + 1] + (data[b + 1] - data[a + 1]) * t;
  out.ahead = data[a + 2] + (data[b + 2] - data[a + 2]) * t;
  return out;
}

/** The spine as the effects read it: relative to the enemy, which is the head. */
export const createSpine = () => Array.from({ length: SEGMENTS + 1 }, (_, i) => ({
  x: 0, y: 0, z: 0, radius: i ? girth((NECK + (i - 1) * SPACING) / LENGTH) : 3.2,
}));

const point = { x: 0, y: 0, ahead: 0 };

/**
 * Put the serpent on a track with its head `s` metres along. `turn` moves each
 * point after that, e.g. to wheel the whole track round.
 */
export function threadBody(e, track, s, turn = null) {
  trackAt(track, s, point);
  turn?.(point);
  e.x = point.x;
  e.y = point.y;
  e.ahead = point.ahead;
  for (let i = 1; i <= SEGMENTS; i++) {
    trackAt(track, s - NECK - (i - 1) * SPACING, point);
    turn?.(point);
    const to = e.spine[i];
    to.x = point.x - e.x;
    to.y = point.y - e.y;
    to.z = e.ahead - point.ahead;
  }
}

/** Keys of the body as it lies now, tail first, so that a track can go on from there. */
export function bodyKeys(e, every = 2) {
  const keys = [];
  for (let i = SEGMENTS; i > 0; i -= every) {
    const p = e.spine[i];
    keys.push([e.x + p.x, e.y + p.y, e.ahead - p.z]);
  }
  keys.push([e.x, e.y, e.ahead]);
  return keys;
}

/** Ease along a way of `length` that starts at full `speed` and comes to rest at the end. */
export function coast(t, speed, length) {
  const brake = Math.min(length, speed * 1.2); // metres over which it slows down
  const cruise = (length - brake) / speed;
  if (t <= cruise) return speed * t;
  const u = clamp((t - cruise) * speed / (2 * brake), 0, 1);
  return length - brake + brake * u * (2 - u);
}
