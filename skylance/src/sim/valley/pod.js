/**
 * Pods: ripe seed heads on tall stalks. Every laser that strikes one makes it
 * swell, and then it throws its seeds at the ship. A charged shot scorches all of
 * them at once, and nobody has to touch it at all.
 */
import { damp, smoothstep } from '../../core/math.js';
import { at, cry, emit, fireShot } from '../core.js';

export const POD = {
  hp: 3,
  radius: 2.1,
  score: 90,
  living: 'plant',
  bystander: true,
  touchy: true,
  create(e) {
    e.swell = 0;
  },
  update(e, _state, dt) {
    e.swell = damp(e.swell, 1 - e.hp / e.maxHp, 9, dt);
    e.telegraph = e.swell;
    e.x = e.baseX + Math.sin(e.t * 0.8 + e.phase) * 0.7;
    e.y = e.baseY + Math.sin(e.t * 1.1 + e.phase) * 0.3;
  },
  onDown(state, e, source) {
    emit(state, 'spores', { ...at(e), radius: 4 });
    const range = state.player.z - e.z;
    if (source !== 'laser' || range < 24) return;
    const count = 3 + state.tuning.volley;
    for (let i = 0; i < count; i++) fireShot(state, e, { offsetX: (i - (count - 1) / 2) * 4.2, offsetY: (i % 2) * 2.4 * smoothstep(24, 60, range), spread: 0.8 });
    emit(state, 'enemyFire', { enemy: e.type, ...at(e) });
    cry(state, e, 'threat');
  },
};
