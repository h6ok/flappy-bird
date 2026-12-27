/**
 * Spinners: long-legged, pale, and patient. One holds a web across the whole
 * course and hangs beside the only hole in it. Cut it loose and the web falls;
 * otherwise go through the hole.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { cry, emit, say, warn } from '../core.js';

/** Radius of the hole a ship fits through. */
export const HOLE = 3.6;
const NOTICE = 105;

export const SPINNER = {
  hp: 6,
  radius: 2.2,
  score: 420,
  living: 'insect',
  create(e) {
    // Where it sits: above the hole, or below if that is high up.
    const above = e.baseY < 9;
    e.web = { x: e.baseX, y: e.baseY, r: HOLE };
    e.seat = { x: e.baseX, y: e.baseY + (above ? HOLE + 2.6 : -HOLE - 2.6) };
    e.stretch = 0;
  },
  update(e, state) {
    const { player } = state;
    const ahead = player.z - e.z;
    const near = smoothstep(150, 70, ahead);
    // It feels its way round the rim as the ship comes closer.
    e.x = e.seat.x + Math.sin(e.t * 0.9 + e.phase) * 1.6;
    e.y = e.seat.y + Math.sin(e.t * 1.7 + e.phase) * 0.5;
    e.stretch = near;
    e.telegraph = clamp(near * (0.6 + 0.4 * Math.sin(e.t * 5)), 0, 1);
    if (!e.warned && ahead < NOTICE) {
      e.warned = true;
      const { x, y } = e.web;
      warn(state, 'gap', { x, y, hw: HOLE, hh: HOLE, ahead: 30, t: ahead / state.speed });
      cry(state, e, 'threat');
      say(state, 'mara', 'A web! Cut its owner loose, or thread the hole!', { once: 'web', urgent: true });
    }
    if (ahead > 0 || e.torn) return;
    e.torn = true;
    if (Math.hypot(player.x - e.web.x, player.y - e.web.y) < HOLE - PLAYER.radius * 0.3) return;
    emit(state, 'silk', { x: player.x, y: player.y, z: e.z, radius: 4 });
    damagePlayer(state, IMPACT.mine, 'enemy');
  },
  onDown(state, e) {
    const { x, y } = e.web;
    emit(state, 'silk', { x, y, z: e.z, radius: 9 });
  },
};
