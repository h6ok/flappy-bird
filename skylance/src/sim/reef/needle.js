/**
 * Needles: slim hunters that race along under the surface with only the fin
 * showing, then leap at the ship in one long arc and dive back in. They come
 * one after the other, from left and right, like stitches.
 */
import { lerp, smoothstep } from '../../core/math.js';
import { emit, warn } from '../core.js';

const STALK = 1;
const LEAP = 1.45;
/** Share of the leap at which it passes the ship. */
const MEET = 0.86;
const BEND = 40;

export const NEEDLE = {
  hp: 1,
  radius: 1.9,
  score: 150,
  living: true,
  keep: true,
  create(e) {
    e.y = -9;
    e.leap = 0;
    e.ahead = 150;
  },
  update(e, state, dt) {
    const { player } = state;
    const t = e.t - e.delay;
    const wait = STALK * state.tuning.warning;
    e.harmless = t < wait;
    if (t < 0) {
      e.z = player.z - e.ahead;
      return;
    }
    if (t < wait) {
      const u = t / wait;
      e.x = 26 * e.side + Math.sin(t * 5) * 1.5;
      e.y = lerp(-6, -1.1, smoothstep(0, 0.4, u));
      e.ahead = lerp(120, 82, u);
      e.telegraph = u;
      if (!e.aim && u > 0.35) {
        e.aim = { x: player.x, y: Math.max(4, player.y) };
        warn(state, 'dash', { ...e.aim, hw: 2.4, hh: 2.4, ahead: 26, t: wait * 0.65 + LEAP * 0.6 });
      }
    } else {
      const u = (t - wait) / LEAP;
      if (!e.leap) emit(state, 'splat', { x: e.x, y: 0.2, z: e.z, radius: 2 });
      e.leap = u;
      const rise = (e.aim.y + 2 + BEND * MEET * MEET) / MEET;
      e.x = lerp(26 * e.side, e.aim.x, u / MEET);
      e.y = -2 + rise * u - BEND * u * u;
      e.ahead = lerp(82, 0, u / MEET);
      if (u > 1.25) e.done = true;
    }
    e.z = player.z - e.ahead;
  },
};
