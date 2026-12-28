/**
 * The Sleeper. It is old, it is afraid of the dark, and it is the size of the
 * place. Nothing here can hurt it. Its `parts` are lamps the keepers left with
 * it; to take their "strength" is to light them, and the bar is its fear.
 *
 * 1. hands: they rise on both sides with two lamps each, and close on the ship.
 * 2. gaze: the head comes up and looks. It brings the night with it.
 * 3. the great lamp: it holds the last lighthouse to its breast and hides it in
 *    its hands, for fear of losing it. The more it burns, the calmer it gets.
 */
import { BOUNDS } from '../../config.js';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { blade, healParts, later, setMode, sparks, wall } from '../canopy/attacks.js';
import { clearSky } from '../canopy/lightning.js';
import { gust } from '../canopy/wind.js';
import { dropItem } from '../combat.js';
import { cry, emit, fireFan, warn } from '../core.js';
import { spawnEnemy } from '../enemies.js';
import { flock } from '../valley/groups.js';
import { dream } from './groups.js';
import { setNight, shine } from './light.js';

const ARRIVE = 6.5;
const CHANGE = 4;
const AHEAD = 96;
const KINDS = { 1: 'hand', 2: 'brow', 3: 'great' };
const REST = { 1: 0.45, 2: 0.4, 3: 0.4 };
/** Seconds that the hands leave the great lamp open: by themselves, or in the light of another one. */
const OPEN = { alone: 3.4, shown: 6.5 };
const LAMP_EVERY = 8.5;
const NEED = 32;
const SATED = 0.3;

const ACTS = { 1: ['tears', 'clap', 'swat', 'sweep'], 2: ['tears', 'swat', 'sigh', 'sweep', 'brood', 'clap'], 3: ['clap', 'tears', 'swat', 'sigh', 'clap', 'brood', 'sweep'] };
const FURIOUS = { 1: ['clap', 'swat', 'tears', 'clap', 'sweep'], 2: ['swat', 'tears', 'clap', 'sigh', 'sweep', 'brood', 'clap'], 3: ['clap', 'swat', 'tears', 'sweep', 'clap', 'sigh', 'swat', 'brood', 'clap', 'sweep'] };

/** A hand as large as a house. */
const harm = (state) => (state.tuning.fury ? 56 : 58);

const part = (name, x, y, z, radius, hp) => ({ name, x, y, z, radius, hp, maxHp: hp, open: false, openFor: 0, hitFlash: 0, charge: 0 });
const face = (e) => ({ x: e.x, y: 11, z: e.z + 34 });
const current = (e) => e.parts.filter((p) => p.hp > 0 && p.name.startsWith(KINDS[e.bossPhase]));

/** Fear left, 1..0: in the end it hardly fights any more. */
const fear = (e) => (e.bossPhase < 3 ? 1 : e.parts[7].hp / e.parts[7].maxHp);

const ATTACKS = {
  /** It weeps: slow heavy drops of dark. */
  tears: (e, state) => sparks(e, state, face(e), 2 + e.bossPhase, { more: 1 }),
  /** One hand comes down where the ship is. */
  swat(e, state) {
    const over = hand(e, state, 'swat', (move) => blade(e, state, face(e), true, move));
    // Once it is awake, the other hand follows.
    if (over && e.bossPhase > 1 && !e.again) {
      setMode(e, 'swat');
      e.again = true;
      return false;
    }
    if (over) e.again = false;
    return over;
  },
  /** An arm passes over the course, high or low. */
  sweep: (e, state) => hand(e, state, 'sweep', (move) => blade(e, state, face(e), false, move)),
  /** Both hands close; between the fingers there is one way through. */
  clap(e, state) {
    const wait = later(state, 1.9);
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.reach = e.telegraph;
    if (!e.spot) {
      const { x } = state.player;
      const to = clamp(x + (x > 0 ? -1 : 1) * (6 + state.rng() * 6), -9, 9);
      e.spot = { x: to, y: 8 };
      warn(state, 'gap', { ...e.spot, hw: 3.9, hh: 7, ahead: 32, t: wait + 0.45 });
      cry(state, e, 'threat');
    }
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      for (const side of [-1, 1]) {
        const edge = e.spot.x + side * 4.4;
        const hw = 22;
        state.beams.push({ id: state.nextId++, kind: 'vertical', x: edge + side * hw, y: 8, hw, hh: 12, z: state.player.z, hd: 40, t: 0.45, from: face(e), living: true, arm: true, hand: 'clap', harm: harm(state) });
      }
      emit(state, 'coil', { id: e.id, radius: 8, seconds: 0.6 });
    }
    for (const beam of state.beams) {
      beam.t = wait + 0.45 - e.modeT;
      beam.z = state.player.z;
    }
    if (e.fired && e.modeT > wait + 0.45) state.beams.length = 0;
    return e.modeT > wait + 1.2;
  },
  /** It breathes out: wind, and a wall of drops with one gap. */
  sigh: (e, state) => wall(e, state, face(e), true, {}),
  /** It dreams. */
  brood(e, state) {
    e.telegraph = clamp(e.modeT / 1, 0, 1);
    if (!e.fired && e.modeT > 1) {
      e.fired = 1;
      for (const entry of dream(flock(`dream-${e.cycle}`, 5 + state.tuning.volley, { side: e.cycle % 2 ? 1 : -1 }))) spawnEnemy(state, { ...entry, brood: true });
      cry(state, e, 'call');
    }
    return e.modeT > 1.8;
  },
};

/** An attack with an arm: a blade in the rules, flesh in the picture. */
function hand(e, state, kind, attack) {
  const over = attack({ living: true, arm: true, hand: kind, harm: harm(state) });
  e.reach = e.telegraph;
  return over;
}

/** From the second phase on it weeps while its arms move, until it has calmed down. */
function weep(e, state) {
  if (e.bossPhase < 2 || fear(e) < 0.3 || !['swat', 'sweep', 'clap'].includes(e.mode) || e.wept === e.cycle || e.modeT < 0.7) return;
  e.wept = e.cycle;
  fireFan(state, face(e), 3, 4.6, { heavy: true, spread: 0.8 });
}

/** A lamp drifts by; its light refills that of the ship. */
function sendLamp(state, e) {
  e.lamps += 1;
  const side = e.lamps % 2 ? 1 : -1;
  spawnEnemy(state, { type: 'beacon', x: side * 8, y: 6 + (e.lamps % 3) * 2.5, path: 'drift', phase: e.lamps });
}

function enterPhase(state, e, phase) {
  Object.assign(e, { bossPhase: phase, cycle: 0, lampIn: 2.5 });
  state.enemyShots.length = 0;
  state.beams.length = 0;
  clearSky(state);
  state.warnings.length = 0;
  emit(state, 'bossPhase', { id: e.id, phase, x: e.x, y: 14, z: e.z + 20 });
  if (phase === 2) {
    setNight(state, true);
    emit(state, 'loom', { id: e.id, radius: 34, seconds: 4.5 });
  }
  setMode(e, 'change');
}

export const SLEEPER = {
  hp: 339,
  radius: 14,
  score: 25000,
  living: true,
  keep: true,
  lastBlast: 12,
  create(e) {
    e.parts = [
      part('hand0', -15.5, 9.5, 40, 2.7, 22), part('hand1', -8.5, 6, 42, 2.7, 22),
      part('hand2', 8.5, 6, 42, 2.7, 22), part('hand3', 15.5, 9.5, 40, 2.7, 22),
      part('brow0', -12, 12, 38, 2.8, 32), part('brow1', 0, 5, 42, 2.8, 32), part('brow2', 12, 12, 38, 2.8, 32),
      part('great', 0, 8.5, 38, 4.2, 155),
    ];
    Object.assign(e, { bossPhase: 1, cycle: 0, ahead: AHEAD + 60, y: 0, rise: 0, gaze: 0, reach: 0, lamps: 0, lampIn: 6, taken: 0, turn: -1, shown: 0, calm: 0, sunk: 1, spot: null });
    setMode(e, 'arrive');
  },
  /** The light of a drifting lamp: it dares to open its hands. */
  struck(state, e) {
    if (e.bossPhase !== 3 || e.mode === 'change' || e.mode === 'dying') return;
    e.shown = OPEN.shown;
    if (e.mode !== 'rest' && !state.beams.length) setMode(e, 'rest');
    cry(state, e, 'hurt');
  },
  update(e, state, dt) {
    e.modeT += dt;
    e.dream = e.bossPhase === 3; // so that the wave of a lamp finds it
    e.shown = Math.max(0, e.shown - dt);
    e.z = state.player.z - e.ahead;
    if (e.mode === 'arrive') {
      const u = clamp(e.modeT / ARRIVE, 0, 1);
      if (!e.called) {
        e.called = true;
        emit(state, 'loom', { id: e.id, radius: 34, seconds: 5.5 });
        emit(state, 'breach', { id: e.id, x: 0, z: e.z + 30, radius: 14 });
        cry(state, e, 'call');
      }
      e.sunk = 1 - smoothstep(0.1, 0.95, u);
      e.ahead = AHEAD + 60 * (1 - smoothstep(0, 1, u));
      if (u === 1) {
        emit(state, 'bossPhase', { id: e.id, phase: 1, x: e.x, y: 14, z: e.z + 20 });
        setMode(e, 'rest');
      }
    } else if (e.mode === 'change') {
      e.telegraph = 0;
      e.ahead = damp(e.ahead, AHEAD, 1, dt);
      if (e.modeT > CHANGE) setMode(e, 'rest');
    } else {
      const left = fear(e);
      if (e.mode === 'rest') {
        e.telegraph = 0;
        // The calmer it is, the longer it only looks.
        if (e.modeT > REST[e.bossPhase] / state.tuning.fireRate + (1 - left) * 1.5 + e.shown * 0.3 + SATED * e.taken) {
          const list = (state.tuning.fury ? FURIOUS : ACTS)[e.bossPhase];
          setMode(e, list[e.cycle++ % list.length]);
        }
      } else if (ATTACKS[e.mode](e, state)) {
        if (e.bossPhase === 1) e.turn = -e.turn;
        if (e.bossPhase === 3) e.shown = Math.max(e.shown, OPEN.alone);
        setMode(e, 'rest');
      }
      weep(e, state);
      if (e.bossPhase > 1) {
        e.lampIn -= dt;
        if (e.lampIn <= 0) {
          e.lampIn = LAMP_EVERY;
          sendLamp(state, e);
        }
      }
    }
    const busy = e.mode === 'arrive' || e.mode === 'change';
    const both = current(e).every((p) => p.x * e.turn < 0); // nothing left in the hand whose turn it is
    for (const p of current(e)) {
      const offered = e.bossPhase === 1 ? both || p.x * e.turn > 0 : e.bossPhase === 2 ? e.mode !== 'sigh' : e.shown > 0;
      p.openFor = !busy && offered ? 1 : 0;
    }
    healParts(e, 0);
    e.rise = damp(e.rise, e.bossPhase > 1 ? 1 : 0, 0.9, dt);
    e.gaze = damp(e.gaze, e.bossPhase > 1 && e.mode !== 'sigh' ? 1 : 0, 1.6, dt);
    e.x = 0;
    if (!ATTACKS[e.mode]) e.reach = damp(e.reach, 0, 3, dt);
  },
  onPartDown(state, e, p) {
    const where = { x: e.x + p.x, y: p.y, z: e.z + p.z };
    // Its own lamps give light like all others.
    shine(state, where, `${e.id}-${p.name}`);
    e.shown = 0;
    if (state.player.shield < (state.tuning.fury ? NEED / 2 : NEED)) dropItem(state, 'ring', { ...where, x: clamp(where.x, -BOUNDS.x + 4, BOUNDS.x - 4) });
    if (!current(e).length) enterPhase(state, e, Math.min(3, e.bossPhase + 1));
  },
  onPlayerDown(state, e) {
    e.taken += 1;
    e.again = false;
    state.glow = 1;
    if (ATTACKS[e.mode]) setMode(e, 'rest');
  },
  onDown(state, e) {
    setNight(state, false);
    shine(state, { x: 0, y: 8.5, z: e.z + 38 }, `${e.id}-great`);
    emit(state, 'weather', { rain: 0, ceiling: 1e4, seconds: 4 });
  },
  /** The lamp burns. One eye after the other closes, the hands fold round the light, and it sinks. */
  updateBeaten(e, state, dt) {
    const t = e.modeT;
    for (const p of e.parts) p.open = false;
    e.telegraph = 0;
    e.reach = damp(e.reach, 0, 2, dt);
    e.calm = smoothstep(1, 7, t);
    e.gaze = 1 - smoothstep(2, 6, t);
    if (!e.sighed && t > 6) {
      e.sighed = true;
      cry(state, e, 'sink');
      gust(state, 0, -0.3, 1.5);
    }
    e.sunk = smoothstep(7.5, 13, t);
    e.z = state.player.z - e.ahead;
    if (t > 14) e.done = true;
  },
};
