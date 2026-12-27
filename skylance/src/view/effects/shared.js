/** The particle and beam pools of a scene, shared by the ship and the effects. */
import { createBeams } from './beams.js';
import { createParticles } from './particles.js';

const pools = new WeakMap();

/** Whoever asks first creates them; `createEffects` updates them once a frame. */
export function sharedPools(scene) {
  let shared = pools.get(scene);
  if (!shared) pools.set(scene, (shared = { particles: createParticles(scene), beams: createBeams(scene) }));
  return shared;
}
