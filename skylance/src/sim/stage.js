/** The stages in play order; the words of a script are in script.js. */
import { CANOPY } from './canopy/stage.js';
import { DEEP } from './deep/stage.js';
import { REEF } from './reef/stage.js';
import { VALLEY } from './valley/stage.js';
import { arch, beam, enemy, flight, gates, item, message, mine, pillar } from './script.js';

export const STAGES = [
  {
    id: 'coast',
    name: 'AZURE COAST',
    length: 4900,
    boss: 'warden',
    bossCall: { speaker: 'warden', text: 'COAST CLOSED. TURN BACK OR SINK.' },
    script: [
      // Warm-up: only darts, one pattern at a time.
      message(50, 'mara', 'Lancer One, the coast is yours. Weapons free.'),
      ...flight(90, 'dart', 'sweep', 5, { side: -1 }),
      item(330, 'ring', 0, 8),
      ...flight(330, 'dart', 'sweep', 5, { side: 1, shape: 'trail', y: 1 }),
      message(400, 'tobi', 'Tap for lasers. Hold for the big green one.'),
      pillar(560, -11), pillar(610, 12), pillar(660, -12, 28),
      ...flight(560, 'dart', 'dive', 3, { shape: 'line' }),

      // Rising: surface targets, then craft that ask for a lock-on.
      enemy(860, 'turret', -9, 1.6), enemy(890, 'turret', 9, 1.6),
      ...flight(740, 'weaver', 'cross', 4, { shape: 'trail', side: 1, reward: 'laser' }),
      message(760, 'tobi', 'Wobbly ones! Lock on and let go!'),
      enemy(980, 'skiff', -6, 1.3), enemy(1020, 'skiff', 6, 1.3, { phase: 2 }),
      ...flight(960, 'dart', 'loop', 5),
      ...arch(1190, 13), item(1190, 'bomb', 0, 6),
      ...flight(1140, 'dart', 'overtake', 4, { shape: 'stack' }),
      ...flight(1190, 'aegis', 'station', 1),
      enemy(1370, 'turret', -5, 1.6), enemy(1370, 'turret', 11, 1.6),

      // Slalom. The hoops lead through its hardest line.
      message(1480, 'mara', 'Old signal hoops ahead. Thread them if you dare.'),
      ...gates(1640, [[0, 0, 8], [75, 7, 9], [150, 1, 5], [225, -8, 6], [300, -4, 11], [375, 5, 11], [450, 9, 6]]),
      pillar(1600, -13), pillar(1600, 13), pillar(1680, -5, 30), pillar(1755, 13), pillar(1755, -6, 18),
      pillar(1830, 7, 26), pillar(1830, -9), pillar(1905, 2, 22), pillar(1905, 13),
      ...arch(1980, 15, 12), pillar(2055, -3, 26), pillar(2055, 13), pillar(2130, 2, 24), pillar(2130, -12),
      ...flight(1560, 'dart', 'dive', 3, { shape: 'line' }),
      mine(1790, 0, 10), mine(1870, -2, 9), mine(1870, 5, 5), mine(2020, 2, 7), mine(2100, -8, 8),
      ...flight(1880, 'weaver', 'cross', 3, { shape: 'trail', side: -1, y: 2 }),
      pillar(2215, -12), item(2210, 'ring', 3, 8), pillar(2290, 12, 26), pillar(2350, -13, 28),

      // Mid-boss, with a few guests in case it falls early.
      message(2150, 'mara', 'Heavy contact, high and behind. It is a Harrow!'),
      enemy(2230, 'harrow', 0, 27),
      mine(2560, -9, 6), mine(2600, 9, 9),
      ...flight(2620, 'dart', 'overtake', 3, { shape: 'stack', side: -1, reward: 'ring' }),
      ...arch(2790, 14, 13), mine(2850, 0, 6), mine(2856, 6, 9), mine(2856, -6, 9),
      enemy(2990, 'skiff', 8, 1.3), item(2900, 'bomb', -6, 7),
      ...flight(2980, 'dart', 'cross', 4, { shape: 'trail', side: -1, y: 2 }),

      // Breather.
      item(3370, 'ring', -3, 8), item(3420, 'laser', 3, 9),
      message(3230, 'quill', 'I lit this coast once, when the lamps were ours.'),
      message(3370, 'tobi', 'He gets poetic near water. Eyes up!'),
      ...flight(3170, 'dart', 'loop', 3, { shape: 'line' }),
      pillar(3400, -14, 34), pillar(3440, 14, 34),
      mine(3500, -7, 9), mine(3500, 7, 9), mine(3508, 0, 12), mine(3516, 0, 4),

      // Climax: every trick at once.
      enemy(3470, 'interceptor', 0, 0, { side: 1 }),
      ...flight(3560, 'aegis', 'station', 2, { shape: 'line', reward: 'bomb' }),
      ...flight(3600, 'dart', 'sweep', 5, { side: -1, y: 3 }),
      ...arch(3860, 12), enemy(3900, 'turret', 0, 1.6),
      ...flight(3790, 'layer', 'lay', 1, { side: 1 }),
      enemy(3830, 'interceptor', -2, 0, { side: -1 }), enemy(3860, 'interceptor', 3, 1, { side: 1, delay: 0 }),
      message(3960, 'quill', 'Two gunships. Someone woke the good silver.'),
      ...flight(4010, 'gunship', 'station', 2, { shape: 'line', x: 0, reward: 'ring' }),
      ...flight(4100, 'weaver', 'cross', 5, { shape: 'trail', side: 1, y: 3 }),
      pillar(4180, -13, 28), pillar(4230, 13, 28), pillar(4290, -10), pillar(4350, 11),
      enemy(4360, 'skiff', 0, 1.3), enemy(4390, 'skiff', -8, 1.3, { phase: 1 }), enemy(4390, 'skiff', 8, 1.3, { phase: 3 }),
      ...flight(4330, 'dart', 'overtake', 5, { shape: 'stack', side: -1 }),
      ...flight(4470, 'weaver', 'sweep', 5, { side: 1 }),
      ...arch(4740, 14, 12), mine(4700, -5, 7), mine(4700, 5, 7), mine(4706, 0, 11),
      ...flight(4590, 'dart', 'dive', 5),
      pillar(4860, -14, 12), pillar(4860, 14, 12), pillar(4930, -14, 30), pillar(4930, 14, 30),
      item(4780, 'ring', 0, 8), item(4830, 'bomb', 5, 8), item(4830, 'laser', -5, 8),
      message(4640, 'mara', 'The water is boiling ahead. That is no ship.'),
      message(4790, 'quill', 'The Warden. It was built to keep us out.'),
    ].sort((a, b) => a.at - b.at),
  },
  REEF,
];

/** Not for players yet, but they can be started by name. */
const DRAFTS = [VALLEY, CANOPY, DEEP];

export const stageById = (id) => [...STAGES, ...DRAFTS].find((stage) => stage.id === id) ?? STAGES[0];
