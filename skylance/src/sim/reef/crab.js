/**
 * Crabs that hold a slab of shell before them like a shield. Lasers bounce off
 * it, a charge shot knocks it away. They sidle along with the ship and throw stones.
 */
import { clamp, damp } from '../../core/math.js';
import { fireFan } from '../core.js';

export const CRAB = {
  hp: 4,
  radius: 2.9,
  shield: 4,
  score: 400,
  living: true,
  fireEvery: 2.7,
  telegraph: 0.8,
  update(e, state, dt) {
    const ahead = state.player.z - e.z;
    const before = e.x;
    if (ahead < 130) e.x = damp(e.x, clamp(state.player.x, e.baseX - 4.5, e.baseX + 4.5), 1.1, dt);
    e.pace = dt > 0 ? (e.x - before) / dt : 0;
  },
  fire: (e, state) => fireFan(state, { x: e.x, y: e.y + 2.2, z: e.z + 1.5 }, 3, 4, { spread: 1 }),
};
