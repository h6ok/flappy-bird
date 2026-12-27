/**
 * Jellies: they rise from the water in curtains and drift across the course.
 * They do nothing to anybody, but touching one hurts, and one that bursts
 * stings those next to it: a single good shot can clear a whole curtain.
 */
import { damp, smoothstep } from '../../core/math.js';
import { damageArea } from '../combat.js';
import { at, emit } from '../core.js';

const STING = { radius: 7, damage: 2, delay: 0.09 };

export const JELLY = {
  hp: 1,
  radius: 2,
  score: 70,
  living: true,
  bystander: true,
  create(e) {
    e.stung = 0;
    e.rise = 0;
  },
  update(e, state, dt) {
    const ahead = state.player.z - e.z;
    e.rise = Math.max(e.rise, smoothstep(200, 120, ahead));
    e.x = e.baseX + Math.sin(e.t * 0.5 + e.phase) * 1.4;
    e.y = -5 + (e.baseY + 5) * e.rise + Math.sin(e.t * 1.6 + e.phase) * 0.7;
    e.telegraph = damp(e.telegraph, ahead < 40 ? 1 : 0, 4, dt); // brighter when something comes close
  },
  onDown(state, e) {
    emit(state, 'splat', { ...at(e), radius: 1.6 });
    damageArea(state, e, STING.radius, STING.damage, 'mine');
  },
};
