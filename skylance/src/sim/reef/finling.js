/**
 * Finlings: a shoal with one will. It swims a path as a rolling cloud, bursts
 * apart when one of them is hit, balls up with every eye on the ship and then
 * pours itself through the spot where the ship was. Few that are left lose heart.
 */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { warn } from '../core.js';
import { pathDuration, samplePath } from '../paths.js';

const PATH = 'shoal';
const BALL_TIME = 1.25;
const BALL_AHEAD = 62;
/** Seconds between two of them in the stream. */
const GAP = 0.09;
const SPEAR_SPEED = 98;
/** With this share of the shoal gone, the others flee. */
const FAINT = 0.6;

const GOLDEN = 2.39996;
const lead = { x: 0, y: 0, ahead: 0 };

function setMode(shoal, mode) {
  shoal.mode = mode;
  shoal.t = 0;
}

/** The common will; the first member to move in a step decides for all of them. */
function think(shoal, group, state, dt) {
  shoal.time = state.time;
  shoal.t += dt;
  shoal.age += dt;
  shoal.fright = Math.max(0, shoal.fright - dt * 0.75);
  if (group.down > shoal.down) {
    shoal.down = group.down;
    shoal.fright = 1;
  }
  const { mode } = shoal;
  if (mode === 'swim') {
    if (group.down >= group.total * FAINT || state.enemies.some((other) => other.type === 'omen')) {
      shoal.left = shoal.t;
      setMode(shoal, 'flee');
    }
    else if (shoal.t >= pathDuration(PATH)) {
      setMode(shoal, 'ball');
      shoal.fright = 0;
    }
  } else if (mode === 'ball') {
    const warning = BALL_TIME * state.tuning.warning;
    if (!shoal.aim && shoal.t > 0.35) {
      const { x, y } = state.player;
      shoal.aim = { x, y };
      warn(state, 'dash', { x, y, hw: 3, hh: 3, ahead: 30, t: warning - 0.35 });
    }
    if (shoal.t >= warning) setMode(shoal, 'spear');
  }
}

export const FINLING = {
  hp: 1,
  radius: 2.6,
  score: 120,
  living: true,
  bystander: 'panic',
  keep: true,
  create(e) {
    e.slot = e.phase;
    e.mood = 'swim';
    e.fright = 0;
    e.ahead = 200;
  },
  update(e, state, dt) {
    const { player } = state;
    const group = state.groups[e.group];
    const shoal = (group.shoal ??= { mode: e.path === 'panic' ? 'panic' : 'swim', t: 0, age: 0, fright: 0, down: 0, aim: null, time: -1 });
    if (shoal.time !== state.time) think(shoal, group, state, dt);
    const { slot } = e;
    const { mode, t } = shoal;
    const r = Math.sqrt((slot + 0.5) / group.total);
    e.mood = mode;
    e.fright = shoal.fright;

    if (mode === 'panic') {
      // Something is behind them: they do not even look at the ship.
      const around = slot * GOLDEN;
      e.fright = 1;
      e.harmless = true;
      e.x = Math.cos(around) * (5 + 13 * r) + Math.sin(t * 3 + slot) * 1.2;
      e.y = Math.max(1.8, 8 + Math.sin(around) * (3 + 5 * r) + Math.cos(t * 2.6 + slot) * 0.8);
      e.ahead = 215 + (slot % 5) * 9 - 62 * t;
      if (e.ahead < -14) e.done = true;
    } else if (mode === 'swim' || mode === 'flee') {
      const lag = slot * 0.055;
      const path = mode === 'swim' ? shoal.t : Math.min(shoal.left + t, pathDuration(PATH));
      samplePath(PATH, Math.max(0, path - lag), lead);
      const roll = slot * GOLDEN + shoal.age * 0.8;
      // The cloud breathes, and a fright blows it apart.
      const spread = r * (6.4 + Math.sin(shoal.age * 1.7) * 0.9) * (1 + shoal.fright * 1.5);
      let x = lead.x * e.side + e.baseX + Math.cos(roll) * spread * 1.35;
      let y = lead.y + e.baseY + Math.sin(roll) * spread * 0.75;
      let ahead = lead.ahead + Math.sin(slot * 5.1) * 5;
      if (mode === 'flee') {
        const away = smoothstep(0, 1.8, t - lag);
        x += Math.cos(slot * GOLDEN) * 90 * away;
        y += (6 + Math.sin(slot * GOLDEN) * 8) * away;
        ahead += 60 * away;
        if (t > 2.6) e.done = true;
      }
      const follow = e.t < 0.1 ? 1e3 : 5;
      e.x = damp(e.x, x, follow, dt);
      e.y = Math.max(1.6, damp(e.y, y, follow, dt));
      e.ahead = damp(e.ahead, ahead, follow, dt);
    } else if (mode === 'ball') {
      const roll = slot * GOLDEN + shoal.age * 0.8 + t * t * 3.2;
      e.telegraph = clamp(t / (BALL_TIME * state.tuning.warning), 0, 1);
      const spread = r * (7.5 - 3 * e.telegraph);
      const aim = shoal.aim ?? player;
      e.x = damp(e.x, aim.x + Math.cos(roll) * spread, 5, dt);
      e.y = Math.max(1.6, damp(e.y, aim.y + 1 + Math.sin(roll) * spread, 5, dt));
      e.ahead = damp(e.ahead, BALL_AHEAD + Math.sin(slot * 5.1) * 2 + e.telegraph * 6, 4, dt);
    } else {
      // Those that wait their turn keep circling; then each follows the one before.
      const own = t - slot * GAP;
      const roll = slot * GOLDEN + shoal.age * 4;
      const spread = own < 0 ? r * 3.4 : 1.5;
      e.telegraph = 1;
      e.x = damp(e.x, shoal.aim.x + Math.cos(roll) * spread, 7, dt);
      e.y = Math.max(1.6, damp(e.y, shoal.aim.y + Math.sin(roll) * spread, 7, dt));
      if (own > 0) e.ahead -= SPEAR_SPEED * smoothstep(0, 0.35, own) * dt;
      if (e.ahead < 0) e.y += 70 * dt; // clears the camera
      if (e.ahead < -14) e.done = true;
    }
    e.z = player.z - e.ahead;
  },
};
