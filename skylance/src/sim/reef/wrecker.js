/**
 * Mid-boss: the Wrecker, a hermit crab that wears the stern of a ship. Its claws
 * guard the soft body in the doorway of the wreck.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { aimAtPoint, cry, emit, fireShot, say, warn } from '../core.js';

const ARRIVE = 2.8;
const STAY = 27;
const HOLD = 56;
const LANE = 8.6;
const CHARGE = { warning: 1.5, time: 1.5 };

const part = (name, x, y, z, radius, hp, open) => ({ name, x, y, z, radius, hp, maxHp: hp, open, hitFlash: 0, charge: 0 });
const world = (e, p) => ({ x: e.x + p.x, y: e.y + p.y, z: e.z + p.z });

function setMode(e, mode) {
  Object.assign(e, { mode, modeT: 0, fired: 0, spot: null });
  for (const p of e.parts) p.charge = 0;
}

const ATTACKS = {
  /** Lifts a claw full of rubble and hurls it at the marked spot. */
  hurl(e, state) {
    const wait = 1.1 * state.tuning.warning;
    const claw = e.arm;
    claw.charge = clamp(e.modeT / wait, 0, 1);
    if (!e.spot) {
      const { x, y } = state.player;
      e.spot = { x, y };
      warn(state, 'dash', { x, y, hw: 4, hh: 4, ahead: 30, t: wait + 0.4 });
    }
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      const from = world(e, claw);
      for (const [dx, dy] of [[0, 0], [-3, 1.6], [3, 1.6], [-2, -2.4], [2, -2.4]]) {
        const at = { x: from.x + dx * 0.5, y: from.y + dy * 0.5, z: from.z };
        state.enemyShots.push({ id: state.nextId++, ...at, ...aimAtPoint(at, state, e.spot.x + dx, e.spot.y + dy), life: 5, heavy: true });
      }
      emit(state, 'enemyFire', { enemy: e.type, ...from });
    }
    return e.modeT > wait + 1;
  },
  /** Bubbles over: a wide fan, and the soft body lies open meanwhile. */
  spray(e, state) {
    const wait = 0.95 * state.tuning.warning;
    const heart = e.parts[2];
    heart.charge = clamp(e.modeT / wait, 0, 1);
    if (e.fired < 2 && e.modeT > wait + e.fired * 0.5) {
      const from = world(e, heart);
      const count = 4 + e.fired + state.tuning.volley;
      for (let i = 0; i < count; i++) fireShot(state, from, { offsetX: (i - (count - 1) / 2) * 4.6, heavy: true, kind: 'spat' });
      emit(state, 'enemyFire', { enemy: e.type, ...from });
      e.fired += 1;
    }
    return e.modeT > wait + 1.7;
  },
  /** Scuttles down one half of the course, ship on its back and all. */
  charge(e, state, dt) {
    const wait = CHARGE.warning * state.tuning.warning;
    if (!e.spot) {
      e.spot = { x: state.player.x < 0 ? -LANE : LANE };
      warn(state, 'lane', { x: e.spot.x, y: 7.5, hw: 7, hh: 8, ahead: 30, t: wait + 0.6 });
      say(state, 'mara', 'It is coming straight at you! Change sides!', { once: 'wreckerCharge', urgent: true });
    }
    e.x = damp(e.x, e.spot.x, 4, dt);
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    const u = clamp((e.modeT - wait) / CHARGE.time, 0, 1);
    e.ahead = lerp(HOLD + 8 * e.telegraph, -34, u * u * 0.4 + u * 0.6);
    if (Math.abs(e.ahead) < 6 && Math.abs(e.x - state.player.x) < 5.8 + PLAYER.radius) damagePlayer(state, IMPACT.ram, 'ram');
    if (u < 1) return false;
    // It has run past; it digs itself in and comes up in front again.
    e.telegraph = 0;
    setMode(e, 'arrive');
    return false;
  },
};

export const WRECKER = {
  hp: 58,
  radius: 5.5,
  score: 3500,
  living: true,
  keep: true,
  create(e) {
    e.parts = [part('clawLeft', -6.3, 7.2, 7.5, 2.8, 15, true), part('clawRight', 6.3, 7.2, 7.5, 2.8, 15, true), part('heart', 0, 5, 4.6, 2.5, 28, false)];
    e.arm = e.parts[0];
    e.cycle = 0;
    e.pace = 0;
    e.ahead = HOLD + 14;
    e.y = -20;
    setMode(e, 'arrive');
  },
  update(e, state, dt) {
    const { player } = state;
    const [left, right, heart] = e.parts;
    const guarded = left.hp > 0 || right.hp > 0;
    const before = e.x;
    e.modeT += dt;
    if (e.mode === 'arrive') {
      const u = smoothstep(0, ARRIVE, e.modeT);
      if (e.modeT <= dt * 1.5) {
        e.x = clamp(player.x * 0.4, -5, 5);
        e.ahead = HOLD + 14;
      }
      e.y = lerp(-22, 0, u);
      e.ahead = damp(e.ahead, HOLD, 1.2, dt);
      if (!e.called && e.modeT > 1) {
        e.called = true;
        cry(state, e, 'call');
        emit(state, 'splat', { x: e.x, y: 0.3, z: player.z - e.ahead, radius: 4 });
      }
      if (e.modeT > ARRIVE) setMode(e, 'idle');
    } else if (e.mode === 'leave') {
      e.y -= 9 * dt;
      e.ahead += 10 * dt;
      if (e.modeT > 2.6) e.done = true;
    } else if (e.mode === 'idle') {
      e.ahead = damp(e.ahead, HOLD, 2, dt);
      e.x = damp(e.x, Math.sin(e.t * 0.6) * 7, 1.6, dt);
      if (e.modeT > (guarded ? 0.8 : 1) / state.tuning.fireRate) {
        if (e.t > STAY) {
          setMode(e, 'leave');
          say(state, 'quill', 'It has had enough. Let it dig.');
        } else {
          e.cycle += 1;
          const arm = e.cycle % 2 ? left : right;
          e.arm = arm.hp > 0 ? arm : arm === left ? right : left;
          setMode(e, e.cycle % 4 === 3 ? 'charge' : guarded && e.cycle % 4 !== 0 ? 'hurl' : 'spray');
          cry(state, e, 'threat');
        }
      }
    } else if (ATTACKS[e.mode](e, state, dt)) setMode(e, 'idle');
    // Between the claws it shows itself only while it sprays.
    heart.open = e.mode !== 'leave' && e.mode !== 'arrive' && (!guarded || e.mode === 'spray');
    for (const claw of [left, right]) claw.open = claw.hp > 0 && e.mode !== 'leave' && e.mode !== 'arrive';
    e.pace = dt > 0 ? (e.x - before) / dt : 0;
    e.z = player.z - e.ahead;
  },
  onPartDown(state, e, down) {
    down.charge = 0;
    if (e.mode === 'hurl' && e.arm === down) setMode(e, 'idle');
    if (e.parts[0].hp <= 0 && e.parts[1].hp <= 0) say(state, 'quill', 'Both claws. Now the soft part, in the doorway.', { once: 'claws' });
    else say(state, 'tobi', 'It dropped a claw! It has a spare!', { once: 'claw' });
  },
  onDown(state) {
    say(state, 'tobi', 'It left the ship behind. Finders keepers!', { urgent: true });
  },
  onPlayerDown(_state, e) {
    if (e.mode === 'hurl' || e.mode === 'spray') setMode(e, 'idle');
  },
};
