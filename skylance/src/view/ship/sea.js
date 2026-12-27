/**
 * How the sea acts on the craft, by stage: light from below, glowing wakes, and
 * a hull that gets wet and dries again. Stages that are not listed have dark,
 * deep water, which does none of this.
 */
import { clamp, damp } from '../../core/math.js';
import { surfaceOf } from '../effects/surface.js';
import { smoothstep } from '../effects/timing.js';

/** `below`: light the water throws up (linear RGB); `alive`: 0..1, glowing plankton in the wake. */
const SEAS = {
  reef: { below: [0.05, 0.62, 0.72], alive: 1 },
};
const DARK = { below: [0, 0, 0], alive: 0 };

/** Water thrown up by something huge reaches the craft from this far ahead, metres, and after this long, s. */
const REACH = 90;
const DRYING = 6.5;

export function createSea() {
  let sea = DARK;
  let surface = surfaceOf();
  let soakIn = 0; // seconds until the falling water hits
  let soak = 0; // seconds it goes on
  const now = {
    wet: 0, // 0..1
    raining: false, // water is falling on the craft at this moment
    alive: 0,
    below: [0, 0, 0],
  };
  return {
    now,
    onEvent(event, player) {
      if (event.type === 'start') {
        sea = SEAS[event.stage] ?? DARK;
        surface = surfaceOf(event.stage);
        soakIn = soak = now.wet = 0;
      } else if (event.type === 'breach' && surface.wet && event.radius >= 5 && Math.abs(event.z - player.z) < REACH) {
        soakIn = 0.55;
        soak = 1.3;
      }
    },
    update(dt, { y }, time) {
      if (soak > 0) {
        soakIn -= dt;
        if (soakIn <= 0) soak -= dt;
      }
      now.raining = soak > 0 && soakIn <= 0;
      now.alive = sea.alive;
      // Skimming a living sea keeps the belly and the wings damp.
      const damped = sea.alive * 0.45 * (1 - smoothstep(2, 3.6, y));
      if (now.raining) now.wet = damp(now.wet, 1, 6, dt);
      else if (now.wet < damped) now.wet = damp(now.wet, damped, 1.5, dt);
      else now.wet = Math.max(damped, now.wet - dt / DRYING);
      // Light from the sea floor: strong close to it, moving like light through waves.
      const near = clamp(1.25 - y / 13, 0.22, 1);
      const waves = 0.86 + 0.09 * Math.sin(time * 2.1) + 0.05 * Math.sin(time * 5.3 + 1);
      for (let i = 0; i < 3; i++) now.below[i] = sea.below[i] * near * waves;
    },
  };
}
