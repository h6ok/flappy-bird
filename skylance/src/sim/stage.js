/**
 * Stage scripts. `at` is the rail distance the entry is placed at; it spawns
 * once the ship is within SPAWN_AHEAD. `kind` selects enemy, obstacle or item.
 */

const enemy = (at, type, x, y, extra) => ({ at, kind: 'enemy', type, x, y, ...extra });
const pillar = (at, x, height = 22, width = 3) => ({
  at, kind: 'obstacle', type: 'pillar', x, y: height / 2, hw: width, hh: height / 2, hd: width,
});
const beam = (at, y) => ({ at, kind: 'obstacle', type: 'beam', x: 0, y, hw: 24, hh: 1.4, hd: 1.4 });
const item = (at, type, x, y) => ({ at, kind: 'item', type, x, y });
const message = (at, speaker, text) => ({ at, kind: 'message', speaker, text });

function wing(at, type, y, count = 5) {
  return Array.from({ length: count }, (_, i) =>
    enemy(at + Math.abs(i - (count - 1) / 2) * 8, type, (i - (count - 1) / 2) * 5, y, { phase: i * 0.5 }),
  );
}

export const STAGES = [
  {
    id: 'coast',
    name: 'AZURE COAST',
    length: 2600,
    boss: 'warden',
    script: [
      message(60, 'ops', 'Lancer One, you are clear to engage.'),
      ...wing(260, 'dart', 8),
      item(420, 'ring', 0, 8),
      pillar(480, -8), pillar(520, 9),
      ...wing(600, 'dart', 11, 3), ...wing(640, 'dart', 5, 3),
      enemy(760, 'turret', -9, 1.5), enemy(790, 'turret', 9, 1.5),
      item(860, 'bomb', 6, 6),
      beam(940, 9), pillar(980, 0),
      ...wing(1060, 'weaver', 8, 5),
      message(1080, 'wing', 'They weave. Hold fire and lock on!'),
      item(1200, 'laser', -4, 8),
      enemy(1300, 'gunship', 0, 10),
      pillar(1420, -10), pillar(1420, 10), pillar(1470, -4), pillar(1520, 5),
      ...wing(1600, 'dart', 7, 7),
      item(1720, 'ring', 5, 10),
      enemy(1780, 'turret', 0, 1.5), enemy(1800, 'turret', -7, 1.5), enemy(1800, 'turret', 7, 1.5),
      ...wing(1920, 'weaver', 10, 7),
      enemy(2080, 'gunship', -7, 9), enemy(2100, 'gunship', 7, 9),
      item(2220, 'ring', 0, 7), item(2260, 'bomb', 0, 10),
      ...wing(2320, 'dart', 9, 5),
      message(2460, 'ops', 'Huge signature ahead. Brace yourself!'),
    ].sort((a, b) => a.at - b.at),
  },
];
