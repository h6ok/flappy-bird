/** Groups of valley creatures for a stage script. Kept apart from the creatures' rules, so that a script needs none of them. */

/** A flock of moths; it comes in when the ship reaches `at`. */
export function flock(at, count, { side = 1, x = 0, y = 0, reward } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'moth', x, y, path: 'none', side, phase: i, delay: i * 0.16, group: `${at}-moth`, groupSize: count, reward,
  }));
}

/** Metres before a roost at which its moths appear. */
export const ROOST_AHEAD = 220;

/** Moths asleep along the course from `place` on, `[metres further on, x, y]` each. */
export function roost(place, spots) {
  return spots.map(([dz, x, y], i) => ({
    at: place + dz - ROOST_AHEAD, kind: 'enemy', type: 'moth', x, y, path: 'roost', phase: i, group: `${place}-roost`, groupSize: spots.length,
  }));
}

/** `count` borers one after the other, `gap` seconds apart. */
export function burrow(at, count, { gap = 1.5, reward } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'borer', x: 0, y: 0, path: 'none', side: i % 2 ? 1 : -1, delay: i * gap, phase: i, group: `${at}-borer`, groupSize: count, reward,
  }));
}

/** Radius of the hole in a web. */
export const HOLE = 3.6;

/** A web across the course with a hole at `x`, `y`, and the spinner that holds it. */
export const web = (at, x, y) => ({ at, kind: 'enemy', type: 'spinner', x, y, phase: (at % 5) * 0.7 });
