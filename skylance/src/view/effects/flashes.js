/**
 * Lightning that lights up large parts of the picture. Every flash has to pass
 * here, for players with photosensitive epilepsy: never more than three in any
 * second, each a single soft pulse without flicker, and far from white.
 */
import { prefersReducedMotion } from './timing.js';

/** Seconds between two flashes: a fourth one comes 1.26 s after the first. */
export const GAP = 0.42;
const RISE = 0.07;
const FALL = 4.2; // 1/s

/**
 * The flash of the moment, 0..1, and where it comes from. Whatever a strike
 * should light reads this: rain, clouds, the craft, and the sky of a stage.
 */
export const skyLight = { value: 0, x: 0, y: 0, z: 0 };

export function createFlashes() {
  let since = Infinity;
  let peak = 0;
  let from = 0;
  return {
    /** @param {number} strength 0..1 @returns {boolean} false when it came too soon after the last one */
    flash(strength, x, y, z) {
      if (since < GAP) return false;
      from = skyLight.value;
      since = 0;
      peak = Math.max(from, Math.min(1, strength) * (prefersReducedMotion() ? 0.22 : 1));
      Object.assign(skyLight, { x, y, z });
      return true;
    },
    update(dt) {
      since += dt;
      skyLight.value = since < RISE ? from + (peak - from) * (since / RISE) : peak * Math.exp(-(since - RISE) * FALL);
      if (skyLight.value < 0.004) skyLight.value = 0;
    },
    clear() {
      since = Infinity;
      peak = from = skyLight.value = 0;
    },
  };
}
