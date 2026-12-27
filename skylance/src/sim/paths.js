/**
 * Flight paths for choreographed enemies. Keys are [seconds, x, y, ahead],
 * where `ahead` is the distance in front of the ship, so a path looks the same
 * at any flying speed. `side: -1` in the stage script mirrors x.
 */
export const PATHS = {
  /** In from the side, hold in front, then bank away where it came from. */
  sweep: [
    [0, 105, 18, 140], [1.2, 52, 14, 104], [2.3, 14, 10, 80], [3.8, -5, 8, 62],
    [5.4, -7, 9, 54], [6.8, 6, 12, 54], [8, 44, 24, 72], [9.2, 120, 42, 120],
  ],
  /** Out of the sun: a steep dive, a level pass and over the canopy. */
  dive: [
    [0, 0, 62, 150], [1.1, 0, 38, 116], [2.2, 0, 13, 88], [3.4, 0, 7, 68],
    [4.8, 0, 7, 50], [5.8, 0, 18, 28], [6.7, 0, 48, -14],
  ],
  /** Head-on, then a full loop before the pass. */
  loop: [
    [0, 0, 9, 220], [1.5, 0, 8, 130], [2.6, 0, 9, 80], [3.4, 0, 21, 64], [4, 0, 28, 84],
    [4.6, 0, 20, 104], [5.4, 0, 9, 90], [6.8, 0, 7, 54], [7.8, 0, 19, 28], [8.7, 0, 48, -14],
  ],
  /** From behind past the wingtip, a short stand-off, then a climb away. */
  overtake: [
    [0, 11, 9, -24], [0.8, 10, 9, 12], [1.6, 7, 9, 58], [2.6, 1, 9, 86], [4.4, -5, 8, 66],
    [6.2, 5, 10, 58], [7.6, 10, 18, 80], [8.8, 60, 40, 130],
  ],
  /** Straight across the bow. */
  cross: [
    [0, 105, 11, 120], [1.6, 42, 9, 88], [3, 10, 8, 64], [4.4, -10, 9, 64], [5.8, -42, 12, 88], [7.2, -110, 20, 120],
  ],
  /** Slow crossing further out, for craft that drop something on the way. */
  lay: [
    [0, 100, 20, 150], [1.6, 34, 12, 118], [2.8, 14, 9, 108], [6.4, -14, 9, 104], [7.8, -36, 16, 116], [9.2, -110, 34, 150],
  ],
  /** A shoal: rises out of the distance, winds across the bow twice and gathers in front. */
  shoal: [
    [0, 74, 3, 215], [1.4, 38, 5, 130], [2.5, 14, 9, 74], [3.4, -6, 11, 44], [4.3, -17, 8, 34], [5.3, -9, 4.5, 40],
    [6.3, 8, 6, 42], [7.2, 13, 11, 56], [8.2, 0, 10, 70],
  ],
  /** Slides in from high up and holds station: for heavy craft. */
  station: [
    [0, 34, 46, 150], [1.8, 14, 20, 96], [3, 2, 10, 70], [6, -4, 8, 56], [9, 5, 9, 54],
    [11.5, 0, 11, 58], [13, 10, 26, 86], [14.4, 40, 58, 130],
  ],
};

export const pathDuration = (name) => PATHS[name].at(-1)[0];

/** Cubic through the keys; writes `x`, `y` and `ahead` to `out`. */
export function samplePath(name, t, out) {
  const keys = PATHS[name];
  const last = keys.length - 1;
  let i = 0;
  while (i < last - 1 && t >= keys[i + 1][0]) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const before = keys[Math.max(0, i - 1)];
  const after = keys[Math.min(last, i + 2)];
  const span = b[0] - a[0];
  const u = Math.max(0, Math.min(1, (t - a[0]) / span));
  const u2 = u * u;
  const u3 = u2 * u;
  const h1 = 2 * u3 - 3 * u2 + 1;
  const h2 = u3 - 2 * u2 + u;
  const h3 = 3 * u2 - 2 * u3;
  const h4 = u3 - u2;
  const axis = (k) => {
    const m0 = ((b[k] - before[k]) / (b[0] - before[0])) * span;
    const m1 = ((after[k] - a[k]) / (after[0] - a[0])) * span;
    return a[k] * h1 + m0 * h2 + b[k] * h3 + m1 * h4;
  };
  out.x = axis(1);
  out.y = axis(2);
  out.ahead = axis(3);
  return out;
}
