/**
 * Beacons: lamps of the old keepers on chains, dark for a hundred years. Shots
 * light them; then they stay and burn. `path: 'drift'`: it keeps ahead of the
 * ship for a while before it falls behind.
 */
import { damp } from '../../core/math.js';
import { shine } from './light.js';

const DRIFT = { ahead: 64, stay: 7 };

export const BEACON = {
  hp: 3,
  radius: 2.6,
  score: 100,
  living: 'lamp',
  bystander: true,
  touchy: false,
  create(e) {
    // One more than the glass takes: a lamp that is lit is not gone.
    e.parts = [{ name: 'glass', x: 0, y: 0, z: 0, radius: 2.6, hp: 3, maxHp: 3, open: true, hitFlash: 0, charge: 0.6 }];
    Object.assign(e, { lit: 0, harmless: true, ahead: 0 });
    if (e.path === 'drift') Object.assign(e, { keep: true, ahead: 130 });
    else e.keep = false;
  },
  update(e, state, dt) {
    const [glass] = e.parts;
    if (glass.hp > 0 && e.hp <= glass.hp) e.hp = glass.hp + 1;
    e.y = e.baseY + Math.sin(e.t * 0.9 + e.phase) * 0.5;
    e.x = e.baseX + Math.sin(e.t * 0.5 + e.phase * 2) * 0.5;
    if (glass.hp <= 0) e.lit = damp(e.lit, 1, 5, dt);
    if (e.path !== 'drift') return;
    if (e.t < DRIFT.stay && glass.hp > 0) e.ahead = damp(e.ahead, DRIFT.ahead, 2.4, dt);
    else e.ahead -= state.speed * 0.8 * dt;
    e.z = state.player.z - e.ahead;
    if (e.ahead < -14) e.done = true;
  },
  onPartDown(state, e) {
    e.radius = 0; // shots pass a lamp that burns
    state.score += BEACON.score;
    shine(state, e, e.id);
  },
};
