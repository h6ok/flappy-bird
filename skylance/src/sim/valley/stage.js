/**
 * Stage 3, Spore Valley. Everything here is drawn to a light, and the ship
 * carries one: when to show it, when to fly dark and when to let go is what this
 * stage is about. The ground listens, the air sleeps, and the middle of the
 * stage is a wall of closed wings that should better stay closed.
 */
import { enemy, gates, item, message, pillar } from '../script.js';
import { burrow, flock, roost, web } from './groups.js';

const pod = (at, x, y) => enemy(at, 'pod', x, y, { phase: (at % 7) * 0.7 });

/** Two walls of sleepers, near enough to touch. */
const SLEEPERS = Array.from({ length: 22 }, (_, i) => [i * 21, (i % 2 ? -1 : 1) * (10.5 + (i % 3) * 2), 4 + ((i * 5) % 4) * 3.2]);

export const VALLEY = {
  id: 'valley',
  name: 'SPORE VALLEY',
  length: 5300,
  boss: 'velvet',
  flights: 12, // formations downed for full marks
  script: [
    // Mist. One light in it, and what comes to it.
    message(50, 'mara', 'Mushrooms like houses. Tobi, you grew up here?'),
    ...flock(110, 4, { side: 1 }),
    message(230, 'tobi', 'They were as high as my knee. We picked them.'),
    message(380, 'quill', 'Moths love a light, Lancer. Hold your charge, then let go.'),
    ...flock(560, 6, { side: -1, reward: 'laser' }),
    pillar(700, 12, 26), pillar(770, -11, 24),
    item(690, 'ring', -3, 8),

    // The ground is awake.
    pod(860, -6, 6), pod(880, 7, 8), pod(960, 0, 5),
    message(740, 'mara', 'Those pods swell when hit. Charge, or leave them be.'),
    ...burrow(930, 2),
    message(900, 'tobi', 'The furrows! It hears the engine! Step on it!'),
    pod(1170, -9, 7), pod(1185, 9, 5), pod(1200, 0, 10),
    ...flock(1190, 6, { side: 1 }),
    ...burrow(1330, 2, { gap: 1.3, reward: 'bomb' }),
    pillar(1480, -9, 28), pillar(1540, 9, 26), item(1560, 'ring', 0, 6), item(2010, 'ring', 5, 8),

    // Webs between the stems.
    web(1690, -4, 7),
    message(1400, 'quill', 'Where there are spinners, the wind has stopped for years.'),
    pillar(1770, 13, 30), pillar(1850, -13, 30),
    web(1880, 5, 10), pod(1960, -4, 5), pod(1970, 4, 11),
    ...flock(1830, 7, { side: -1 }),
    web(2080, 0, 5),
    ...gates(2150, [[0, 0, 7], [70, 6, 9], [140, 2, 12], [210, -6, 8], [280, -8, 5], [350, 0, 8]]),
    message(2100, 'tobi', 'Hoops? Those are ours! We hung them for the kites!'),
    ...burrow(2230, 2),

    // The roost: dark, silent, and no attack at all unless somebody shines.
    item(2560, 'bomb', 0, 7),
    message(2470, 'mara', 'Every wall is full of wings. They sleep. Fly dark.'),
    ...roost(2700, SLEEPERS),
    message(2690, 'tobi', 'No light. No light. Please. No light.'),
    message(2950, 'quill', 'A hundred years of keepers, and none dared to come in here.'),

    // The gate breaker.
    item(3215, 'ring', 0, 8),
    message(3200, 'mara', 'Something heavy, right behind you!'),
    enemy(3240, 'stag', 0, 0, { path: 'none' }),

    item(3960, 'ring', 0, 8),

    // Everything at once under the big caps.
    ...flock(4060, 7, { side: 1, reward: 'laser' }),
    pod(4290, -7, 6), pod(4300, 7, 8), pod(4310, 0, 11),
    ...burrow(4160, 2, { gap: 1.2 }),
    web(4430, -6, 9), item(4480, 'ring', -6, 8),
    ...flock(4380, 8, { side: -1 }),
    pillar(4500, 12, 30), pillar(4560, -12, 30),
    web(4640, 6, 6), pod(4700, -8, 5), pod(4710, 0, 9), pod(4720, 8, 6),
    ...burrow(4640, 3, { gap: 1.1, reward: 'bomb' }),
    message(4020, 'mara', 'The whole valley is up! Use your light!'),

    // Stillness, and two eyes.
    message(4900, 'tobi', 'I dreamed of this place. It had her eyes.'),
    item(5030, 'laser', -3, 8), item(5060, 'ring', 3, 8), item(5090, 'bomb', 0, 6),
    message(5040, 'quill', 'The second lamp is close. So is its keeper.'),
  ].sort((a, b) => a.at - b.at),
};
