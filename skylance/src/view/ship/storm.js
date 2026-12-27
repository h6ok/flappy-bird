/** What the weather above the clouds does to the craft: rain on the hull, vapour, static. */
import { clamp, damp } from '../../core/math.js';
import { climateOf } from '../effects/weather.js';

/** A strike or its leader charges the hull from this far, metres. */
const REACH = 20;
const DISCHARGE = 1.8; // seconds

export function createStorm() {
  let on = false;
  let ceiling = 0;
  let falling = 0;
  let building = 0; // seconds of a leader close by that are left
  const now = {
    rain: 0, // 0..1, on the canopy
    wet: 0, // 0..1, on the hull
    humid: 0, // 0..1: vapour condenses around the craft
    static: 0, // 0..1: sparks creep over the hull
  };
  /** 1 right beside the craft, 0 out of reach. It counts where it will pass, not how far ahead. */
  const near = (event, player) =>
    clamp(1.25 - Math.hypot(event.x - player.x, Math.max(0, Math.abs(event.z - player.z) - 25)) / REACH, 0, 1);
  return {
    now,
    onEvent(event, player) {
      if (event.type === 'start') {
        const climate = climateOf(event.stage);
        on = Boolean(climate);
        ceiling = climate?.ceiling ?? 0;
        falling = climate?.rain ?? 0;
        building = 0;
        Object.assign(now, { rain: falling, wet: falling, humid: on ? 1 : 0, static: 0 });
      } else if (!on) return;
      else if (event.type === 'weather') {
        falling = event.rain ?? falling;
        ceiling = event.ceiling ?? ceiling;
      } else if (event.type === 'leader') {
        if (near(event, player) > 0.3) building = event.seconds ?? 0.9;
      } else if (event.type === 'strike') {
        building = 0;
        now.static = Math.max(now.static, near(event, player));
      }
    },
    update(dt, { y }) {
      if (!on) return;
      const rain = y < ceiling ? falling : 0;
      now.rain = damp(now.rain, rain, 1.6, dt);
      now.wet = damp(now.wet, rain * 0.9, rain > now.wet ? 1.5 : 0.35, dt);
      building = Math.max(0, building - dt);
      if (building > 0) now.static = Math.min(Math.max(now.static, 0.45), now.static + dt * 0.8);
      else now.static = Math.max(0, now.static - dt / DISCHARGE);
    },
  };
}
