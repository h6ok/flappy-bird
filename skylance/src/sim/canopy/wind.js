/** Gusts. They push the ship sideways or up, never faster than it can steer against. */
import { damp } from '../../core/math.js';
import { emit } from '../core.js';

/** Metres per second of a full gust. */
const FORCE = 12;

/** @param {number} x -1..1 @param {number} y -1..1 */
export function gust(state, x, y, seconds) {
  Object.assign(state.wind, { toX: x * FORCE, toY: y * FORCE, left: seconds });
  emit(state, 'gust', { x, y, seconds });
}

export function updateWind(state, dt) {
  const { wind } = state;
  if (wind.left <= 0 && wind.x === 0 && wind.y === 0) return;
  wind.left -= dt;
  const blowing = wind.left > 0;
  // It swells, so that a hand has time to answer.
  wind.x = damp(wind.x, blowing ? wind.toX : 0, 2.4, dt);
  wind.y = damp(wind.y, blowing ? wind.toY : 0, 2.4, dt);
  if (!blowing && Math.hypot(wind.x, wind.y) < 0.05) wind.x = wind.y = 0;
}
