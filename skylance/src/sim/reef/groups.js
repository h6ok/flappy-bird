/** Groups of reef creatures for a stage script. Kept apart from the creatures' rules, so that a script needs none of them. */

/** A shoal for a stage script; it starts when the ship reaches `at`. */
export function shoal(at, count, { side = 1, x = 0, y = 0, reward, panic = false } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at, kind: 'enemy', type: 'finling', x, y, path: panic ? 'panic' : 'shoal', side, phase: i, group: `${at}-finling`, groupSize: count, reward,
  }));
}

/** A curtain of jellies with a hole in it: `rows` of strings, `.` nobody, `o` a jelly. All of them down counts as a formation. */
export function curtain(place, rows, { x = 0, top = 13, gapX = 5, gapY = 4.2 } = {}) {
  const groupSize = rows.join('').split('o').length - 1;
  return rows.flatMap((row, j) => [...row].flatMap((sign, i) => (sign === 'o' ? [{
    at: place + ((i * 7 + j * 5) % 4) * 1.5, kind: 'enemy', type: 'jelly', x: x + (i - (row.length - 1) / 2) * gapX, y: top - j * gapY, phase: i * 0.8 + j * 1.7, group: `${place}-jelly`, groupSize,
  }] : [])));
}

/** `count` needles from alternating sides, `gap` seconds apart. */
export function stitches(place, count, { side = 1, gap = 0.55, reward } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    at: place, kind: 'enemy', type: 'needle', x: 0, y: 0, path: 'none', side: i % 2 ? -side : side, delay: i * gap, phase: i,
    group: `${place}-needle`, groupSize: count, reward,
  }));
}
