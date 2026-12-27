/**
 * What the lightning is about to do, for the sign above the aim. A lane follows
 * the ship: lead it to what the strike should hit. Then it locks: leave it.
 */
import { PLAYER } from '../config.js';
import { HALF } from '../sim/canopy/lightning.js';

const sign = { kind: null, level: 0, hot: false };
function set(kind, level) {
  sign.kind = kind;
  sign.level = Math.min(1, Math.max(0, level));
  sign.hot = kind === 'locked';
  return sign;
}

/**
 * @returns {{ kind: 'follows' | 'locked' | null, level: number, hot: boolean }} the same object each time.
 *   `follows`: it takes aim, `level` grows until it locks; `locked`: the ship is still in the lane, `level`
 *   is the time left. Whoever is out of a locked lane needs no sign.
 */
export function boltSign({ bolts, player }) {
  let aiming = null;
  let nearest = null;
  for (const bolt of bolts) {
    if (!bolt.locked) aiming = bolt;
    else if (bolt.foot === 0 && Math.abs(player.x - bolt.x) < HALF + PLAYER.radius) nearest = nearest && nearest.aim + nearest.lock - nearest.t < bolt.aim + bolt.lock - bolt.t ? nearest : bolt;
  }
  if (nearest) return set('locked', 1 - (nearest.t - nearest.aim) / nearest.lock);
  if (aiming) return set('follows', aiming.t / aiming.aim);
  return set(null, 0);
}
