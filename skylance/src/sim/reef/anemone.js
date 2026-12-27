/**
 * Anemones: they sit on the rocks with their arms spread, gulp, and spit globs.
 * Struck, or with the ship too near, they fold up.
 */
import { damp } from '../../core/math.js';
import { fireShot } from '../core.js';

export const ANEMONE = {
  hp: 3,
  radius: 2.4,
  score: 180,
  living: true,
  fireEvery: 2.2,
  telegraph: 0.8,
  create(e) {
    e.spread = 0;
  },
  update(e, state, dt) {
    const ahead = state.player.z - e.z;
    const shy = e.hitFlash > 0 || ahead < 14;
    e.spread = damp(e.spread, shy || ahead > 170 ? 0 : 1, shy ? 14 : 1.6, dt);
  },
  fire(e, state) {
    const from = { x: e.x, y: e.y + 1.6, z: e.z + 0.8 };
    const count = 3 + state.tuning.volley;
    for (let i = 0; i < count; i++) fireShot(state, from, { offsetX: (i - (count - 1) / 2) * 4.4, spread: 1.4, kind: 'spat' });
  },
};
