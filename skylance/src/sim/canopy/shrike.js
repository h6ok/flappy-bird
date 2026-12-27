/**
 * Shrikes: thin black things with hooked beaks and no eyes. They gather in front
 * of the ship into two long blades that turn about one spot, and the whole mill
 * comes down on it. Between the blades there is room, but one has to turn with them.
 */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { cry, warn } from '../core.js';

const GATHER = 2.3;
const COME = 2.5;
const AHEAD = 66;
const SPIN = 0.95; // rad/s
const SPACING = 2.9;

function think(mill, state, dt) {
  mill.time = state.time;
  mill.t += dt;
  const wait = GATHER + 0.9 * state.tuning.warning;
  const pace = mill.t < wait ? 1.6 : 1;
  mill.angle += SPIN * pace * dt;
  if (!mill.hub && mill.t > GATHER) {
    const { x, y } = state.player;
    mill.hub = { x: clamp(x, -9, 9), y: clamp(y, 5, 11) };
    mill.call = true;
    warn(state, 'dash', { ...mill.hub, hw: 2.4, hh: 2.4, ahead: 30, t: 0.9 * state.tuning.warning + COME * 0.7 });
  }
  mill.wait = wait;
}

const fleeing = (e, state, dt) => {
  const n = e.phase;
  const u = e.t - (n % 6) * 0.13;
  e.harmless = true;
  e.x = Math.cos(n * 2.39996) * (7 + (n % 5) * 3.2) + Math.sin(e.t * 3 + n) * 1.4;
  e.y = Math.max(2, 9 + e.baseY + Math.sin(n * 2.39996) * (4 + (n % 3) * 2) + Math.cos(e.t * 2.6 + n));
  e.ahead += (u > 0 ? 58 : 0) * dt;
  if (e.ahead > 250) e.done = true;
};

export const SHRIKE = {
  hp: 1,
  radius: 1.9,
  score: 120,
  living: 'storm',
  bystander: 'flee',
  keep: true,
  create(e) {
    e.ahead = e.path === 'flee' ? -16 : 190;
    e.roll = 0;
    e.y = 26;
    e.mode = e.path === 'flee' ? 'flee' : 'gather';
  },
  update(e, state, dt) {
    if (e.mode === 'flee') {
      fleeing(e, state, dt);
      e.z = state.player.z - e.ahead;
      return;
    }
    const group = state.groups[e.group];
    const mill = (group.mill ??= { time: -1, t: 0, angle: 0, hub: null, wait: 9 });
    if (mill.time !== state.time) think(mill, state, dt);
    if (mill.call) {
      mill.call = false;
      cry(state, e, 'threat');
    }
    const arm = e.phase % 2 ? 1 : -1;
    const place = Math.floor(e.phase / 2);
    const angle = (mill.angle * e.side + (arm > 0 ? 0 : Math.PI));
    const reach = 1.3 + place * SPACING;
    const hub = mill.hub ?? { x: e.baseX, y: 9 + e.baseY };
    const x = hub.x + Math.cos(angle) * reach;
    const y = hub.y + Math.sin(angle) * reach;
    e.roll = angle;
    const coming = mill.t - mill.wait;
    if (coming < 0) {
      e.mode = 'gather';
      e.harmless = mill.t < GATHER;
      e.telegraph = mill.hub ? clamp((mill.t - GATHER) / (mill.wait - GATHER), 0, 1) : 0;
      const follow = 1.5 + 6 * smoothstep(0.4, GATHER, mill.t);
      e.x = damp(e.x, x, follow, dt);
      e.y = damp(e.y, y, follow, dt);
      e.ahead = damp(e.ahead, AHEAD, 2.2, dt);
    } else {
      e.mode = 'come';
      e.telegraph = 1;
      e.x = damp(e.x, x, 9, dt);
      e.y = damp(e.y, y, 9, dt);
      e.ahead -= (AHEAD / COME) * dt * (0.7 + 0.6 * clamp(coming / COME, 0, 1.6));
      if (e.ahead < -14) e.done = true;
    }
    e.z = state.player.z - e.ahead;
  },
};
