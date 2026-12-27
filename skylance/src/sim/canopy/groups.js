/** Groups of storm creatures and the weather for a stage script. Kept apart from the creatures' rules, so that a script needs none of them. */

/** Shrikes that wheel in front of the ship like the blades of a mill, then come. `turn`: 1 or -1. */
export function wheel(at, count, { x = 0, y = 0, turn = 1, reward } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'shrike', x, y, path: 'wheel', side: turn, phase: i, group: `${at}-shrike`, groupSize: count, reward,
  }));
}

/** Shrikes in flight from something: past the ship from behind, without a look at it. */
export function exodus(at, count, { y = 0 } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'shrike', x: 0, y, path: 'flee', phase: i, group: `${at}-flee`, groupSize: count,
  }));
}

/** Lanterns in the air, `[metres further on, x, y]` each; a strike jumps from one to the next. */
export const lanterns = (at, spots) => spots.map(([dz, x, y], i) => ({ at: at + dz, kind: 'enemy', type: 'lantern', x, y, phase: i * 0.8 }));

/** Rays, one behind the other. */
export function glide(at, count, { side = 1, y = 0, reward } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'ray', x: 0, y, path: 'none', side, phase: i, delay: i * 1.5, group: `${at}-ray`, groupSize: count, reward,
  }));
}

export const eel = (at, side, y = 8) => ({ at, kind: 'enemy', type: 'eel', x: 0, y, path: 'none', side });

/** Lightning looks for the ship, `count` times, every so many seconds. */
export const storm = (at, count, every = 4) => ({ at, kind: 'storm', count, every });
export const weather = (at, rain, ceiling = 1e4, seconds = 4) => ({ at, kind: 'weather', rain, ceiling, seconds });
export const wind = (at, x, y = 0, seconds = 1.6) => ({ at, kind: 'gust', x, y, seconds });
