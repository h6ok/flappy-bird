/**
 * Stage 4, Storm Canopy. The storm looks for the ship, and strikes where it was.
 * Whoever knows that decides what the lightning hits. Everything up here flees
 * from something below; the crew begins to understand from what.
 */
import { enemy, gates, item, message, pillar } from '../script.js';
import { eel, exodus, glide, lanterns, storm, weather, wheel, wind } from './groups.js';

export const CANOPY = {
  id: 'canopy',
  name: 'STORM CANOPY',
  length: 5850,
  boss: 'nimbus',
  flights: 9, // formations downed for full marks
  script: [
    // Up through the rain. What lives here comes the other way round: from behind, and in a hurry.
    message(50, 'mara', 'No more desk. I am in the air, Lancer, on your wing.'),
    ...exodus(170, 14),
    message(200, 'tobi', 'They did not even look at us. What are they afraid of?'),
    ...wheel(330, 8, { turn: 1 }),
    message(400, 'mara', 'They turn like a mill! Slip in between and turn along!'),
    item(560, 'ring', 0, 8),
    ...wheel(610, 10, { turn: -1, reward: 'laser' }),
    pillar(720, -12, 24), pillar(790, 12, 26),

    // The first strikes, with something to lead them into.
    message(860, 'quill', 'It strikes where you fly. So choose where you fly.'),
    storm(900, 6, 3.4),
    ...lanterns(1090, [[0, -7, 6], [14, -9, 10], [28, -5, 8]]),
    ...lanterns(1200, [[0, 6, 9], [14, 9, 6], [28, 4, 5], [42, 8, 11]]),
    message(1160, 'tobi', 'See the balloons? Fly at them, then hop aside!'),
    ...lanterns(1340, [[0, -3, 9], [12, 3, 6], [24, -2, 4], [36, 4, 10]]),
    item(1420, 'bomb', 0, 7), item(1500, 'ring', 4, 7),
    ...wheel(1330, 10, { turn: 1 }),
    pillar(1560, -10, 28), pillar(1620, 11, 22),

    // Hides that no shot gets through.
    message(1540, 'mara', 'My guns do nothing to that hide. Give it lightning!'),
    eel(1580, 1),
    storm(1640, 4, 3.6),
    item(1860, 'ring', -4, 8),
    ...glide(2000, 2, { side: -1 }),
    message(2040, 'quill', 'Mind the wake of the big ones. It throws you.'),
    eel(2200, -1, 9), storm(2240, 2, 3.6),

    // Wind between the islands.
    message(2430, 'tobi', 'Somebody hung hoops up here, too? Who are you people?'),
    wind(2500, 0.8), wind(2600, -0.8), wind(2700, 0.8), wind(2800, -0.8),
    ...gates(2510, [[0, 0, 8], [75, 6, 9], [150, -3, 7], [225, 5, 10], [300, -5, 8], [375, 0, 7]]),
    pillar(2580, -12, 26), pillar(2660, 12, 28), pillar(2740, -12, 24), pillar(2820, 13, 30),
    ...glide(2690, 3, { side: 1, reward: 'bomb' }),
    ...wheel(2900, 10, { turn: -1 }),
    item(3090, 'ring', 0, 8),

    // The lid.
    message(3030, 'mara', 'The light is going. Something is above us. All of it.'),
    enemy(3160, 'mantle', 0, 0, { path: 'none' }),
    item(4460, 'ring', 0, 8),

    // The whole sky is on the move.
    ...exodus(4510, 14),
    message(4520, 'mara', 'They all climb. What are they climbing away from?'),
    ...wheel(4600, 12, { turn: 1, reward: 'laser' }),
    storm(4710, 6, 3.4),
    eel(4730, 1), eel(4870, -1, 6),
    ...lanterns(4850, [[0, -8, 7], [14, -3, 10], [28, 3, 7], [42, 8, 10]]),
    ...lanterns(5070, [[0, 8, 5], [14, 4, 9], [28, -1, 6], [42, -6, 9]]),
    message(4780, 'quill', 'From the one below. I felt it turn in its sleep.'),
    ...glide(5030, 3, { side: -1 }),
    item(5000, 'ring', -5, 8),
    pillar(5150, 12, 28), pillar(5220, -12, 28),
    ...wheel(5250, 12, { turn: -1, reward: 'bomb' }),

    // The eye of the storm.
    weather(5460, 0, 4, 4),
    message(5510, 'tobi', 'It stopped. I can see stars. Why did it stop?'),
    item(5580, 'laser', -3, 8), item(5610, 'ring', 3, 8), item(5640, 'bomb', 0, 6),
    message(5680, 'quill', 'Because the storm is alive, boy. And it is looking at us.'),
  ].sort((a, b) => a.at - b.at),
};
