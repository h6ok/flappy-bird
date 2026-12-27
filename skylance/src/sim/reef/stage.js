/**
 * Stage 2, Sunken Reef. It begins as a swim through a garden at sunset and gets
 * emptier and darker the nearer the serpent is. New here: curtains of jellies
 * with a hole to thread or a chain to set off, hunters that stitch across the
 * course from the water, and a shadow that passes below twice before anybody
 * says its name. In the end everything alive comes the other way.
 */
import { arch, enemy, gates, item, message, pillar } from '../script.js';
import { curtain, shoal, stitches } from './groups.js';

const anemone = (at, x, extra) => enemy(at, 'anemone', x, 1.7, { phase: (at % 5) * 0.4, ...extra });
const crab = (at, x) => enemy(at, 'crab', x, 2.3, { phase: (at % 3) * 0.5 });
const omen = (at, x, y, side = 1) => enemy(at, 'omen', x, y, { path: 'none', side });

export const REEF = {
  id: 'reef',
  name: 'SUNKEN REEF',
  length: 5250,
  boss: 'undertow',
  steadyWarnings: true, // they blink about twice a second
  flights: 12, // formations downed for full marks
  script: [
    // The garden: one creature at a time.
    message(50, 'mara', 'Reef ahead, Lancer. The water is glowing. Is that normal?'),
    ...shoal(80, 8, { side: -1 }),
    message(270, 'tobi', 'They fly! The fish fly! Nobody told me the fish fly!'),
    anemone(420, -8), anemone(520, 7), anemone(545, -3),
    item(590, 'ring', 3, 8),
    pillar(640, 12, 24), pillar(700, -12),
    ...curtain(800, ['..o.o..', '.oo.oo.', '.o...o.']),
    message(610, 'quill', 'Jellies. One spark, and the whole curtain sings.'),
    ...shoal(690, 9, { side: 1, reward: 'laser' }),
    crab(1010, -7), crab(1060, 8), anemone(1035, 0),
    message(850, 'tobi', 'That crab holds a door. Charge up and knock!'),
    ...arch(1180, 14, 12), item(1185, 'bomb', 0, 6),

    // Kelp and dusk: from the side and from below.
    message(1090, 'mara', 'Fins in the water, both sides. Watch where they aim.'),
    ...stitches(1130, 4),
    ...curtain(1390, ['oo.ooo', 'oo.ooo', 'ooo.oo']),
    anemone(1470, 9), anemone(1500, -9), pillar(1540, -4, 28), pillar(1600, 6, 26),
    ...shoal(1420, 10, { side: -1, y: 1 }),
    ...gates(1720, [[0, 0, 8], [70, -6, 6], [140, -1, 11], [210, 6, 8], [280, 9, 5], [350, 2, 9]]),
    ...curtain(1790, ['.....oo', '....ooo']), ...curtain(1860, ['oo....', 'ooo...', 'oo....']),
    pillar(1930, -5, 22), pillar(1935, 13, 30), pillar(2000, 1, 20), pillar(2070, -7, 26),
    message(1640, 'quill', 'Hoops of the old reef patrol. I hung the third one myself.'),
    ...stitches(1900, 3, { side: -1, gap: 0.8 }),

    // The first time it passes.
    omen(2160, 3, -26),
    message(2190, 'mara', 'Lancer... your shadow just overtook you.'),
    item(2330, 'ring', -4, 8), crab(2350, 6), anemone(2380, -8), anemone(2400, 9),
    message(2330, 'tobi', 'Clouds do that. Right? Quill? Clouds do that?'),

    // The wrecks: the crab that wears a ship.
    message(2490, 'mara', 'One of those wrecks is walking!'),
    enemy(2540, 'wrecker', 0, 0, { path: 'none' }),
    ...curtain(3230, ['o.....o', 'o.....o', 'o.....o']),
    item(3420, 'bomb', 5, 7), item(3560, 'ring', -5, 8),

    // Breather in the dark.
    message(3680, 'quill', 'The lamps were not for ships. They kept something asleep.'),
    pillar(3760, -13, 32), pillar(3800, 13, 32),
    message(3810, 'tobi', 'And we just switched them off. Great. Good job, us.'),

    // Everything at once, by its own light.
    ...stitches(3830, 5, { reward: 'laser' }),
    anemone(4000, -5), anemone(4010, 5), crab(4060, 0),
    ...shoal(3960, 12, { side: 1 }),
    ...curtain(4210, ['ooo.ooo', 'oo...oo', 'ooo.ooo']),
    ...arch(4290, 12), crab(4370, -8), crab(4390, 8), anemone(4420, 0),
    ...stitches(4230, 6, { side: -1, gap: 0.42 }),
    ...shoal(4290, 12, { side: -1, reward: 'bomb' }),
    pillar(4500, -9, 26), pillar(4560, 8, 26), anemone(4530, 0),
    ...curtain(4640, ['o.o.o.o', '.o.o.o.', 'o.o.o.o']),

    // Then nothing. And then all of them, the other way.
    omen(4700, -4, -6.5, -1),
    message(4710, 'mara', 'It went quiet. All of it. At once.'),
    ...shoal(4850, 22, { panic: true }),
    message(4880, 'tobi', 'They are not attacking. They are running!'),
    item(5030, 'laser', -3, 8), item(5060, 'bomb', 4, 8),
    message(5080, 'quill', 'Keep your voices down. It listens.'),
  ].sort((a, b) => a.at - b.at),
};
