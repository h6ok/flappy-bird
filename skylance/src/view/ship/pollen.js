/** Pollen that settles on the craft in the valley, and flies off again when it rolls. */
import { clamp, damp } from '../../core/math.js';

/** How much settles in calm flight, by stage, 0..1. */
const AIR = { valley: 0.42 };
/** A cloud of spores or a burst of soil dusts the craft from this far beyond its edge, metres. */
const REACH = 9;

export function createPollen() {
  let air = 0;
  const now = {
    dusted: 0, // 0..1
    shaken: 0, // 0..1, how much is coming off at this moment
  };
  return {
    now,
    onEvent(event, player) {
      if (event.type === 'start') {
        air = AIR[event.stage] ?? 0;
        now.dusted = air;
        now.shaken = 0;
      } else if (air > 0 && (event.type === 'spores' || event.type === 'breach')) {
        const away = Math.hypot(event.x - player.x, (event.y ?? 0) - player.y, Math.max(0, player.z - event.z) * 0.35) - event.radius;
        now.dusted = clamp(now.dusted + 0.6 * clamp(1 - away / REACH, 0, 1), 0, 1);
      }
    },
    update(dt, { rollT }) {
      const before = now.dusted;
      if (rollT > 0) now.dusted = damp(now.dusted, 0, 5, dt);
      // Fresh clouds blow off slowly, down to the light dusting of the air itself.
      else now.dusted = damp(now.dusted, air, now.dusted > air ? 0.16 : 0.12, dt);
      now.shaken = rollT > 0 && dt > 0 ? clamp((before - now.dusted) / dt / 2, 0, 1) : 0;
    },
  };
}
