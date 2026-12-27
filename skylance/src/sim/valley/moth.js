/**
 * Moths: big, dark, with a false face on their wings. They flutter about where
 * no single shot finds them, but no moth can resist a light. While the ship
 * holds a charge they gather in front of it, and one good shot takes them all.
 * Hold it too long and they come for the light, one after the other. A roost
 * sleeps on both sides of the course until such a light, or a hit, wakes it.
 */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { cry, fireShot, warn } from '../core.js';
import { ROOST_AHEAD } from './groups.js';

/** Seconds they circle a light before they come for it. */
export const PATIENCE = 2.3;
/** Sleepers this near, in metres, wake at a light. */
export const EARSHOT = { from: 20, to: 125 };
const LIGHT_AHEAD = 40;
const STAY = 11;
const STOOP = { warning: 0.95, time: 0.62, gap: 0.62 };
/** How many of a woken roost take part; the others only flutter off. */
const BRAVE = 5;
const GOLDEN = 2.39996;

/** What a flock shares; the first member to move in a step decides for all. */
function think(flock, group, state, dt) {
  flock.time = state.time;
  const lit = state.player.charge === 1;
  flock.lit = lit;
  flock.held = lit ? flock.held + dt : Math.max(0, flock.held - dt * 2);
  if (flock.held > PATIENCE * state.tuning.warning) flock.angry = true;
  else if (flock.held === 0) flock.angry = false;
  if (group.down > flock.down && flock.asleep) wake(flock, state);
  flock.down = group.down;
  flock.next -= dt;
}

function wake(flock, state) {
  flock.asleep = false;
  flock.woke = state.time;
  flock.next = 0.5;
}

function setMode(e, mode) {
  e.mode = mode;
  e.modeT = 0;
}

/** Fold the wings, mark the spot where the ship is, and drop on it. */
function beginStoop(e, state) {
  const { x, y } = state.player;
  setMode(e, 'stoop');
  e.aim = { x, y, x0: e.x, y0: e.y, ahead0: e.ahead };
  const wait = STOOP.warning * state.tuning.warning;
  warn(state, 'dash', { x, y, hw: 2.5, hh: 2.5, ahead: 28, t: wait + STOOP.time * 0.7 });
  cry(state, e, 'threat');
}

const MODES = {
  /** On its trunk or cap, wings shut; it only breathes. The course carries the ship past it. */
  roost(e, state, dt, flock) {
    e.z = e.restZ;
    e.ahead = state.player.z - e.z;
    e.harmless = true;
    e.stir = damp(e.stir, flock.asleep ? 0.5 * state.player.charge * smoothstep(150, 90, e.ahead) : 1, 5, dt);
    if (flock.asleep && flock.held > 0.25 && e.ahead > EARSHOT.from && e.ahead < EARSHOT.to) wake(flock, state);
    // The alarm runs along the wall.
    if (!flock.asleep && state.time - flock.woke > 0.12 * (e.phase % 9) + 0.15 && e.ahead > 0) {
      e.brave = e.ahead > 45 && flock.brave++ < BRAVE;
      setMode(e, e.brave ? 'flutter' : 'leave');
    }
    if (e.ahead < -14) e.done = true;
  },

  flutter(e, state, dt, flock) {
    const t = e.t - e.delay;
    const n = e.phase;
    // Two rhythms that never quite repeat, as moths fly.
    const x = e.baseX + Math.sin(t * 0.7 + n * 1.9) * 9 + Math.sin(t * 3.7 + n * 2.7) * 3.2;
    const y = 8.5 + e.baseY + Math.sin(t * 0.9 + n * 2.3) * 3 + Math.sin(t * 5.1 + n) * 1.7;
    const ahead = 66 + (n % 4) * 7 + Math.sin(t * 0.6 + n) * 10;
    e.drawn = damp(e.drawn, flock.lit ? 1 : 0, flock.lit ? 5 : 2, dt);
    const { player } = state;
    const around = n * GOLDEN + e.t * 2.6;
    const near = 2.2 + (n % 3) * 0.9;
    const lampX = player.x + Math.tan(player.yaw) * LIGHT_AHEAD;
    const lampY = Math.max(4, player.y + Math.tan(player.pitch) * LIGHT_AHEAD);
    const goalX = x + (lampX + Math.cos(around) * near - x) * e.drawn;
    const goalY = y + (lampY + Math.sin(around) * near - y) * e.drawn;
    const follow = 2 + 5 * e.drawn;
    e.x = damp(e.x, goalX, follow, dt);
    e.y = Math.max(2, damp(e.y, goalY, follow, dt));
    e.ahead = damp(e.ahead, ahead + (LIGHT_AHEAD + (n % 3) * 1.5 - ahead) * e.drawn, 2.4, dt);
    e.harmless = e.modeT < 0.5;
    if ((flock.angry || e.brave) && flock.next <= 0 && e.modeT > 0.7) {
      flock.next = STOOP.gap / state.tuning.fireRate + 0.2;
      beginStoop(e, state);
    } else if (e.modeT > STAY && !flock.lit) {
      // Every third one does not go without a try.
      if (n % 3) setMode(e, 'leave');
      else if (flock.next <= 0) {
        flock.next = STOOP.gap;
        beginStoop(e, state);
      }
    }
  },

  stoop(e, state, dt) {
    const wait = STOOP.warning * state.tuning.warning;
    const { aim } = e;
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.harmless = false;
    if (e.modeT < wait) {
      // Wings wide: the false face stares.
      e.x = damp(e.x, aim.x0, 3, dt);
      e.y = damp(e.y, Math.max(6, aim.y0 + 1.5), 3, dt);
      e.ahead = damp(e.ahead, 48, 3, dt);
      Object.assign(aim, { sx: e.x, sy: e.y, sa: e.ahead });
      return;
    }
    const u = (e.modeT - wait) / STOOP.time;
    e.x = aim.sx + (aim.x - aim.sx) * u;
    e.y = Math.max(1.6, aim.sy + (aim.y - aim.sy) * Math.min(1, u) + Math.max(0, u - 1) * 22);
    e.ahead = aim.sa * (1 - u);
    if (e.ahead < -14) e.done = true;
  },

  leave(e, _state, dt) {
    const s = e.x < 0 ? -1 : 1;
    e.telegraph = 0;
    e.harmless = true;
    e.x += (s * (12 + 14 * e.modeT) + Math.sin(e.t * 5 + e.phase) * 6) * dt;
    e.y += (4 + 9 * e.modeT) * dt;
    e.ahead += 9 * dt;
    if (e.modeT > 4) e.done = true;
  },
};

export const MOTH = {
  hp: 2,
  radius: 2.3,
  score: 160,
  living: 'insect',
  bystander: 'roost',
  keep: true,
  fireEvery: 2.4,
  telegraph: 0.6,
  /** A puff of dust from each wing: one at the ship, one where it might go. */
  fire(e, state) {
    fireShot(state, { x: e.x - 1.4, y: e.y, z: e.z + 1 }, { spread: 0.7, kind: 'spat' });
    fireShot(state, { x: e.x + 1.4, y: e.y, z: e.z + 1 }, { spread: 1, offsetX: e.phase % 2 ? 4.2 : -4.2, kind: 'spat' });
  },
  create(e) {
    Object.assign(e, { drawn: 0, stir: 0, modeT: 0, ahead: 150, mode: e.path === 'roost' ? 'roost' : 'flutter' });
    if (e.path === 'roost') return;
    e.x = 62 * e.side + e.phase * 4 * e.side;
    e.y = 14;
  },
  update(e, state, dt) {
    const group = state.groups[e.group];
    const flock = (group.flock ??= { time: -1, lit: false, held: 0, angry: false, asleep: e.mode === 'roost', woke: 0, brave: 0, next: 0, down: 0 });
    if (flock.time !== state.time) think(flock, group, state, dt);
    e.restZ ??= e.z - ROOST_AHEAD;
    if (e.t < e.delay) return;
    e.modeT += dt;
    MODES[e.mode](e, state, dt, flock);
    if (e.mode !== 'roost') e.z = state.player.z - e.ahead;
    // Asleep, on the wing to the light, or about to stoop, it does not shed its dust.
    if (e.mode !== 'flutter' || e.drawn > 0.3) e.fireIn = Math.max(e.fireIn, 1);
  },
};
