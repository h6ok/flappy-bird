/**
 * Stage 5, Sleeper's Deep. The sea has opened, and the ship flies down between
 * its walls. The lure called creatures, the lightning struck them; here light is
 * what they need. Nothing has to be shot down but the dark.
 */
import { gates, item, message, pillar } from '../script.js';
import { shoal } from '../reef/groups.js';
import { flock } from '../valley/groups.js';
import { eel, glide, wheel } from '../canopy/groups.js';
import { beacon, dream, night, ridge } from './groups.js';

export const DEEP = {
  id: 'deep',
  name: "SLEEPER'S DEEP",
  length: 5600,
  boss: 'sleeper',
  flights: 10,
  script: [
    // Down between the walls of water. The first lamp, by day.
    message(50, 'mara', 'The sea stepped aside for us. I do not like good manners.'),
    message(210, 'quill', 'Our lamps still hang here. Shoot one. It will not mind.'),
    beacon(330, 0, 8),
    beacon(480, -7, 7), ...dream(shoal(380, 12, { side: 1 })),
    message(420, 'tobi', 'Finlings! But, wrong. Can you see through them?'),
    ridge(560, -1, 0.8),
    message(560, 'quill', 'They are its dreams. Give them light, and they are gone.'),
    ...dream(flock(640, 4, { side: 1 })), beacon(720, 6, 9), ...dream(shoal(600, 14, { side: -1, reward: 'laser' })),
    item(800, 'ring', 0, 8),
    pillar(850, -12, 26), pillar(920, 12, 30),

    // Night: the light goes with the way.
    message(880, 'mara', 'The light above us is closing. Lancer, stay bright!'),
    night(960),
    beacon(1060, 5, 7), ...dream(flock(980, 5, { side: 1 })),
    message(1040, 'quill', 'In the dark, every lamp fills your own light again.'),
    beacon(1260, -6, 10), beacon(1430, 7, 6), ...dream(flock(1200, 6, { side: -1, reward: 'bomb' })),
    pillar(1330, 12, 30), pillar(1390, -12, 26),
    ...dream(wheel(1400, 10, { turn: 1 })), ...dream(glide(1500, 2, { side: -1 })), beacon(1640, 0, 11),
    item(1700, 'ring', -4, 8),
    beacon(1850, -8, 7), ...dream(flock(1700, 6, { side: -1 })), ...dream(shoal(1650, 14, { side: 1 })),
    night(1930, false),

    // Hills that are none.
    message(1960, 'tobi', 'Hills down here. Nice. Did that one just move?'),
    ridge(2000, 1, 1.15), ridge(2130, -1, 1.3), ridge(2290, 1, 1.4),
    ...gates(2060, [[0, 0, 8], [75, 6, 6], [150, -4, 9], [225, -7, 5], [300, 3, 10]]),
    ...dream(glide(2060, 4, { side: 1 })), beacon(2330, 6, 10), beacon(2420, -5, 8),
    message(2250, 'quill', 'That was a breath. We have been flying along its side.'),
    pillar(2200, 13, 24), pillar(2380, -13, 28),
    item(2450, 'bomb', 0, 7),
    ...dream(wheel(2250, 10, { turn: -1 })),
    ...dream([eel(2480, 1)]), ...dream(flock(2600, 5, { side: -1 })), beacon(2640, 7, 7), beacon(2760, -6, 9), beacon(2880, 5, 6),
    message(2560, 'mara', 'No storm to split that hide. Try the lamps!'),

    // A dream as wide as the course.
    message(3010, 'mara', 'That thing from the clouds again! It has no shadow!'),
    ...dream([{ at: 3120, kind: 'enemy', type: 'mantle', x: 0, y: 0, path: 'none' }]),
    item(4390, 'ring', 0, 8),

    // Deep night: everything it ever dreamt.
    night(4430),
    message(4440, 'quill', 'It dreams of all we have seen. It is trying not to wake.'),
    beacon(4540, -5, 8), ...dream(flock(4440, 6, { side: 1 })),
    beacon(4680, 7, 10), ...dream(shoal(4560, 16, { side: -1, reward: 'laser' })),
    pillar(4640, 12, 30), pillar(4740, -12, 30),
    beacon(4830, -7, 6), ...dream(glide(4620, 3, { side: -1 })), ...dream(wheel(4700, 12, { turn: -1 })),
    ...dream([eel(4800, -1)]), beacon(4950, 3, 8), beacon(5040, -6, 9),
    ...dream(flock(4900, 6, { side: 1, reward: 'bomb' })), beacon(5140, 7, 7),
    night(5180, false),

    // The cliff that looks.
    message(5200, 'tobi', 'Everything stopped. Even the cliff is holding its breath.'),
    ridge(5380, 1, 1.7, true),
    item(5260, 'laser', -4, 8), item(5290, 'ring', 0, 8), item(5320, 'bomb', 4, 8),
    message(5400, 'quill', 'It is awake. Do not shoot at it. Light it. It is afraid.'),
  ].sort((a, b) => a.at - b.at),
};
