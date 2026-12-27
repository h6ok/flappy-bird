/**
 * Scripted offsets from the simulated position, as pure functions of time, so
 * the ship and the camera agree on them. `out` is any {x, y, z}.
 */
import { smoothstep } from '../effects/timing.js';

/** The boss blows up first; then the ship peels away. */
export const VICTORY = { peel: 2.3, gone: 6 };

export function victoryOffset(t, out) {
  const go = Math.max(0, t - VICTORY.peel);
  out.x = 5 * go * go * 0.5;
  out.y = go < 0.4 ? -go * 1.2 : (go - 0.4) ** 2 * 7 - 0.48;
  out.z = -go * go * 16;
  return out;
}

/** Shot down for good: a burning dive into the sea from height `y`. */
export function fallOffset(t, y, out) {
  out.x = t * 3.5;
  out.y = Math.max(-y, t * 2.5 - 6 * t * t);
  out.z = -26 * t;
  return out;
}

/** Seconds until `fallOffset` reaches the water. */
export const fallTime = (y) => (2.5 + Math.sqrt(6.25 + 24 * y)) / 12;

/** Losing a craft: hidden for a moment, then the next one sweeps in. */
export const RELAUNCH = { hidden: 0.45, arrive: 1.35 };

export function relaunchOffset(t, out) {
  const k = 1 - smoothstep(RELAUNCH.hidden, RELAUNCH.arrive, t);
  out.x = 0;
  out.y = -1.6 * k;
  out.z = 8.5 * k * k;
  return out;
}
