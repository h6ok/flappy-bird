/** Small helpers shared by the ship, the effects and the camera. */
import { clamp } from '../../core/math.js';
import { settings } from '../../ui/settings.js';

/** Read on use: the player can change it at any time, and it follows the system until then. */
export const prefersReducedMotion = () => settings.reducedMotion;

/**
 * Seconds of game time since the last frame. `advance()` in debug mode
 * simulates many steps and then draws once with a single step as `dt`, so the
 * running `time` is the reliable source. Pausing yields 0.
 */
export function createClock() {
  let last = null;
  return (dt, time) => {
    const elapsed = last === null || dt === 0 ? dt : clamp(time - last, 0, 1);
    last = time;
    return elapsed;
  };
}

export const smoothstep = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

export const random = (lo, hi) => lo + Math.random() * (hi - lo);
