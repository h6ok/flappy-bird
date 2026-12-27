/**
 * Boss of the storm: Nimbus, a jellyfish the size of a thunderhead. The storm is
 * its breath. Three phases:
 * 1. arms: only the ends of four arms hang out of the cloud. Lead its own
 *    lightning into them, and the knots split.
 * 2. bell: it lowers itself over the ship. In there it breathes, in and out, and
 *    the lamps along its throat only open to a strike.
 * 3. crown: it sinks until it looks the ship in the face, heart and all.
 * It is not after anyone. It flees upwards like all the others, and in the end
 * it rains itself out and goes.
 */
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { dropItem } from '../combat.js';
import { cry, emit, say } from '../core.js';
import { spawnEnemy } from '../enemies.js';
import { blade, healParts, setMode, sparks, wall } from './attacks.js';
import { HALF, callBolt, clearSky } from './lightning.js';

const ARRIVE = 6.2;
const PAIN = 2.6;
/** Height and distance of its middle by phase. */
const HOVER = { 1: { y: 25, ahead: 66 }, 2: { y: 23, ahead: 43 }, 3: { y: 16, ahead: 60 } };
const OPEN = { 1: 6, 2: 6, 3: 6.4 };
const REST = { 1: 0.8, 2: 0.7, 3: 0.6 };
/** Seconds between two strikes that look for the ship. */
const BOLTS = { 1: 2.2, 2: 2.2, 3: 2 };
const TIRED = 100;
const NEED = 45;
/** For every ship it has brought down it lets so many seconds more pass between two attacks. */
const SATED = 1.3;

const ACTS = { 1: ['sparks', 'brood', 'lash', 'sparks'], 2: ['breath', 'sparks', 'rim', 'sparks'], 3: ['sparks', 'breath', 'lash', 'brood', 'rim'] };
const FURIOUS = { 1: ['sparks', 'lash', 'sparks', 'brood', 'rim'], 2: ['breath', 'sparks', 'rim', 'breath', 'lash'], 3: ['twin', 'sparks', 'breath', 'twin', 'lash', 'sparks', 'rim'] };

/** On hard it hardly rests any more once it shows its face. */
const pace = (e, state) => (state.tuning.fury ? [1, 2.4, 1, 0][e.bossPhase] : 1);

const part = (name, x, y, z, radius, hp) => ({ name, x, y, z, radius, hp, maxHp: hp, open: false, openFor: 0, hitFlash: 0, charge: 0 });
const mouth = (e) => ({ x: e.x, y: Math.max(9, e.y - 8), z: e.z + 8 });
const KINDS = { 1: 'knot', 2: 'lamp', 3: 'heart' };
const current = (e) => e.parts.filter((p) => p.hp > 0 && p.name.startsWith(KINDS[e.bossPhase]));

const ATTACKS = {
  sparks: (e, state) => sparks(e, state, mouth(e), state.tuning.fury ? 1 + e.bossPhase : Math.min(3, 1 + e.bossPhase)),
  /** An arm comes down where the ship is. */
  lash: (e, state) => blade(e, state, mouth(e), true),
  /** The rim of the bell draws shut. */
  rim: (e, state) => blade(e, state, mouth(e), false),
  /** It breathes: the wind pushes away from the only gap. */
  breath: (e, state) => wall(e, state, mouth(e), true),
  /** Its young. */
  brood(e, state) {
    e.telegraph = clamp(e.modeT / 0.9, 0, 1);
    if (!e.fired && e.modeT > 0.9) {
      e.fired = 1;
      e.broods += 1;
      const s = e.broods % 2 ? 1 : -1;
      for (const [dz, x, y] of [[0, -9, 6], [6, -3, 10], [12, 3, 7], [18, 9, 11]]) spawnEnemy(state, { type: 'lantern', x: x * s, y, phase: dz }, state.player.z - 150 - dz);
      cry(state, e, 'call');
    }
    return e.modeT > 1.5;
  },
  /** Two lanes at once, both marked from the start. */
  twin(e, state) {
    e.telegraph = clamp(e.modeT / 1.2, 0, 1);
    if (!e.fired) {
      e.fired = 1;
      const { x } = state.player;
      const harm = 1.4;
      callBolt(state, { x, harm });
      callBolt(state, { x: x + (x > 0 ? -7 : 7), harm });
    }
    return e.modeT > 2;
  },
};

function enterPhase(state, e, phase) {
  Object.assign(e, { bossPhase: phase, cycle: 0, missed: 0, boltIn: 1.6 });
  state.enemyShots.length = 0;
  state.beams.length = 0;
  clearSky(state);
  state.warnings.length = 0;
  emit(state, 'bossPhase', { id: e.id, phase, x: e.x, y: e.y, z: e.z });
  if (phase === 2) emit(state, 'loom', { id: e.id, radius: 26, seconds: 4 });
  emit(state, 'weather', phase === 2 ? { rain: 0.15, ceiling: 1e4, seconds: 3 } : { rain: 1, ceiling: 1e4, seconds: 2 });
  setMode(e, 'pain');
}

export const NIMBUS = {
  hp: 148,
  radius: 9,
  rod: 20,
  score: 17000,
  living: 'jelly',
  keep: true,
  lastBlast: 10,
  create(e) {
    e.parts = [
      ...[-12, -4.2, 4.2, 12].map((x, i) => part(`knot${i}`, x, i % 3 ? -18 : -16, i % 3 ? 7 : 5, 2.6, 10)),
      ...[-8.5, 0, 8.5].map((x, i) => part(`lamp${i}`, x, i === 1 ? -9.5 : -11.5, 3, 2.7, 14)),
      part('heart', 0, -6.5, 9, 3.3, 66),
    ];
    Object.assign(e, { bossPhase: 1, cycle: 0, missed: 0, broods: 0, taken: 0, boltIn: 1.2, damageTaken: 1, ahead: 150, y: 62, shut: 0, pulse: 0, calm: 0, lit: 0, litAt: -1 });
    setMode(e, 'arrive');
  },
  struck(state, e, bolt) {
    // A strike has three feet, but the cloud lights up once: never more than two flares a second.
    if (e.t - e.litAt > 0.5) Object.assign(e, { lit: 1, litAt: e.t });
    if (['arrive', 'pain', 'dying'].includes(e.mode)) return;
    const x = (bolt?.x ?? e.x) - e.x;
    const reach = HALF + (e.bossPhase === 3 ? 3 : -0.2);
    const near = current(e).filter((p) => Math.abs(p.x - x) < reach).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (!near) {
      e.missed += 1;
      return;
    }
    e.missed = 0;
    near.openFor = OPEN[e.bossPhase];
    e.boltIn = Math.max(e.boltIn, OPEN[e.bossPhase] - 1);
    if (e.mode !== 'rest' && !state.beams.length) setMode(e, 'rest');
    cry(state, e, 'hurt');
  },
  update(e, state, dt) {
    e.modeT += dt;
    if (e.damageTaken === 1 && e.t > TIRED) {
      e.damageTaken = 2;
      say(state, 'quill', 'It is running dry. Every shot counts double now.', { urgent: true });
    }
    const hover = HOVER[e.bossPhase];
    if (e.mode === 'arrive') {
      const u = clamp(e.modeT / ARRIVE, 0, 1);
      if (!e.called) {
        e.called = true;
        emit(state, 'loom', { id: e.id, radius: 30, seconds: 5.5 });
        emit(state, 'weather', { rain: 1, ceiling: 1e4, seconds: 3 });
        cry(state, e, 'call');
      }
      e.y = lerp(62, hover.y, smoothstep(0, 1, u));
      e.ahead = lerp(150, hover.ahead, smoothstep(0, 0.9, u));
      if (u === 1) {
        emit(state, 'bossPhase', { id: e.id, phase: 1, x: e.x, y: e.y, z: e.z });
        setMode(e, 'rest');
      }
    } else {
      if (!state.bolts.length) e.x = damp(e.x, e.bossPhase === 2 ? Math.sin(e.t * 0.5) * 1.5 : Math.sin(e.t * 0.37) * 3, 1, dt);
      e.y = damp(e.y, hover.y + Math.sin(e.t * 0.9) * 0.8, e.mode === 'pain' ? 1.4 : 1.8, dt);
      e.ahead = damp(e.ahead, hover.ahead, 1.3, dt);
      const open = current(e).some((p) => p.open);
      if (e.mode === 'pain') {
        e.telegraph = 0;
        if (e.modeT > PAIN) setMode(e, 'rest');
      } else if (e.mode === 'rest') {
        e.telegraph = 0;
        if (e.modeT > (REST[e.bossPhase] / state.tuning.fireRate) * pace(e, state) + (open ? pace(e, state) : 0) + SATED * e.taken * pace(e, state)) {
          const list = (state.tuning.fury ? FURIOUS : ACTS)[e.bossPhase];
          setMode(e, list[e.cycle++ % list.length]);
          cry(state, e, 'threat');
        }
      } else if (ATTACKS[e.mode](e, state)) setMode(e, 'rest');
      if (!open && !state.bolts.length && e.mode !== 'pain') e.boltIn -= dt;
      if (e.boltIn <= 0 && (e.mode === 'rest' || e.mode === 'sparks' || e.mode === 'brood')) {
        e.boltIn = (BOLTS[e.bossPhase] / Math.sqrt(state.tuning.fireRate)) * Math.max(0.4, pace(e, state));
        // If nobody shows it the way, its charge runs down one of its own limbs.
        const [next] = current(e);
        callBolt(state, { harm: state.tuning.fury && e.bossPhase === 3 ? 1.8 : 1, ...(e.missed >= 1 && next ? { x: e.x + next.x } : {}) });
      }
    }
    healParts(e, dt);
    e.shut = damp(e.shut, e.mode === 'rim' || e.mode === 'breath' ? e.telegraph : 0, 4, dt);
    e.lit = damp(e.lit, 0, 3, dt);
    e.z = state.player.z - e.ahead;
  },
  onPartDown(state, e) {
    e.boltIn = 0.5;
    if (state.player.shield < (state.tuning.fury ? NEED / 2 : NEED)) dropItem(state, 'ring', { x: e.x, y: 8, z: e.z });
    if (!current(e).length) enterPhase(state, e, Math.min(3, e.bossPhase + 1));
  },
  onPlayerDown(_state, e) {
    e.taken += 1;
    if (!['arrive', 'pain', 'dying'].includes(e.mode)) setMode(e, 'rest');
  },
  /** The rain runs out of it, and it rises, lighter and lighter, until it is a star among others. */
  updateBeaten(e, state, dt) {
    const t = e.modeT;
    const before = t - dt;
    for (const p of e.parts) p.open = false;
    e.telegraph = 0;
    e.shut = damp(e.shut, 0, 3, dt);
    e.calm = smoothstep(0.8, 4.5, t);
    if (before <= 0.5 && t > 0.5) emit(state, 'weather', { rain: 0, ceiling: 4, seconds: 5 });
    if (t < 3 && Math.floor(before * 2.2) !== Math.floor(t * 2.2)) {
      const p = e.parts[Math.floor(t * 2.2 * 3) % e.parts.length];
      emit(state, 'bossBurst', { living: 'jelly', x: e.x + p.x, y: Math.max(2, e.y + p.y), z: e.z + p.z, radius: 3 });
    }
    e.y += 13 * smoothstep(1.5, 6, t) * dt;
    e.ahead += 7 * dt;
    e.x = damp(e.x, 0, 0.6, dt);
    e.z = state.player.z - e.ahead;
    if (e.y > 95) e.done = true;
  },
};
