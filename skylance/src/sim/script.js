/**
 * Words the stage scripts are written in. `at` is the rail distance the entry is
 * placed at. Fixed things spawn once the ship is within SPAWN_AHEAD; enemies on a
 * `path` and messages start when the ship itself reaches `at`. The ship covers
 * 42 m each second.
 */

export const enemy = (at, type, x, y, extra) => ({ at, kind: 'enemy', type, x, y, ...extra });
export const pillar = (at, x, height = 22, width = 3) => ({
  at, kind: 'obstacle', type: 'pillar', x, y: height / 2, hw: width, hh: height / 2, hd: width,
});
export const beam = (at, y) => ({ at, kind: 'obstacle', type: 'beam', x: 0, y, hw: 24, hh: 1.4, hd: 1.4 });
export const arch = (at, y, x = 10) => [pillar(at, -x, y + 1), pillar(at, x, y + 1), beam(at, y)];
export const item = (at, type, x, y) => ({ at, kind: 'item', type, x, y });
export const message = (at, speaker, text) => ({ at, kind: 'message', speaker, text });
export const mine = (at, x, y) => enemy(at, 'mine', x, y, { phase: (at % 7) * 0.9 });

/** Slot offsets of a formation: [x, y, delay]. */
const SHAPES = {
  vee: (i, n) => [(i - (n - 1) / 2) * 5, -Math.abs(i - (n - 1) / 2) * 1.1, Math.abs(i - (n - 1) / 2) * 0.14],
  line: (i, n) => [(i - (n - 1) / 2) * 5.5, 0, 0],
  trail: (i) => [0, (i % 2) * 1.6, i * 0.42],
  stack: (i, n) => [(i % 2 ? 3 : -3) * (n > 2 ? 1 : 1.6), (i - (n - 1) / 2) * 2.6, i * 0.2],
};

/**
 * A formation on a named path. Shooting all of it down gives a bonus and `reward`.
 * @param {{ shape?: keyof typeof SHAPES, side?: 1|-1, x?: number, y?: number, reward?: string }} [options]
 */
export function flight(at, type, path, count, { shape = 'vee', side = 1, x = 0, y = 0, reward } = {}) {
  const group = `${at}-${type}`;
  return Array.from({ length: count }, (_, i) => {
    const [dx, dy, delay] = SHAPES[shape](i, count);
    return enemy(at, type, x + dx, y + dy, { path, side, delay, phase: i * 0.5, group, groupSize: count, reward });
  });
}

/** Optional hoops: threading every one of them earns the bonus. */
export function gates(at, spots) {
  return spots.map(([dz, x, y], index) => ({
    at: at + dz, kind: 'gate', x, y, r: 4.4, index, count: spots.length, course: `gates-${at}`,
  }));
}
