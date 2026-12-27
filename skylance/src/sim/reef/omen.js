/**
 * Undertow, long before it shows itself: it overtakes the ship and is gone. Deep
 * down (`y` below the sea floor) only its shadow shows.
 */
import { smoothstep } from '../../core/math.js';
import { createSpine, createTrack, layTrack, threadBody } from './serpent.js';

const SPEED = 74;

export const OMEN = {
  hp: 1,
  radius: 6,
  score: 0,
  living: true,
  keep: true,
  ghost: true,
  bystander: true,
  create(e) {
    e.harmless = true;
    e.spine = createSpine();
    e.track = createTrack(20);
    Object.assign(e, { y: -7, gaze: 0, jaw: 0, frill: 0, pain: 0, calm: 0, sunk: 1, shadow: 0.85 });
  },
  update(e, state) {
    if (!e.from) {
      const keys = [];
      for (let i = 0; i < 18; i++) keys.push([e.baseX + Math.sin(i * 0.9) * 7 * e.side + smoothstep(12, 17, i) * 60 * e.side, e.baseY - smoothstep(12, 17, i) * 8, -270 + i * 34]);
      layTrack(e.track, keys);
      e.from = 225;
    }
    const along = e.from + SPEED * e.t;
    threadBody(e, e.track, along);
    e.sunk = Math.max(1 - smoothstep(0, 0.8, e.t), smoothstep(e.track.length - 40, e.track.length + 60, along));
    if (e.sunk === 1 && e.t > 2) e.done = true;
    e.z = state.player.z - e.ahead;
  },
};
