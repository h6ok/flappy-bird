/**
 * Lanterns: hollow bells full of charge. A strike jumps from one to the next, and
 * into the ship if it is close by. A shot only lets the air out.
 */
import { IMPACT } from '../../config.js';
import { damagePlayer } from '../combat.js';
import { emit } from '../core.js';

const LEAP = 17;
/** A lantern that goes off this close shocks the ship. */
const SHOCK = 7.5;
const FUSE = 0.12;

/** Sets off its neighbours, one after the other. */
function leap(state, from) {
  for (const e of state.enemies) {
    if (e.type !== 'lantern' || e.hp <= 0 || e.fuse !== null) continue;
    if (Math.hypot(e.x - from.x, e.y - from.y, e.z - from.z) < LEAP) e.fuse = FUSE;
  }
}

export const LANTERN = {
  hp: 2,
  radius: 2.1,
  score: 80,
  living: 'jelly',
  bystander: true,
  create(e) {
    Object.assign(e, { fuse: null, mode: 'hang' });
  },
  struck(_state, e) {
    e.fuse ??= 0;
  },
  update(e, state, dt) {
    e.y = e.baseY + Math.sin(e.t * 1.1 + e.phase) * 0.7;
    e.x = e.baseX + Math.sin(e.t * 0.6 + e.phase * 2) * 0.6;
    if (e.fuse === null) return;
    e.telegraph = 1;
    e.fuse -= dt;
    if (e.fuse > 0) return;
    e.hp = 0;
    const { player } = state;
    state.score += LANTERN.score;
    state.hits += 1;
    emit(state, 'enemyDown', { id: e.id, enemy: e.type, radius: 3.4, score: LANTERN.score, x: e.x, y: e.y, z: e.z });
    leap(state, e);
    if (Math.hypot(e.x - player.x, e.y - player.y, e.z - player.z) < SHOCK) damagePlayer(state, IMPACT.mine, 'mine');
  },
};
