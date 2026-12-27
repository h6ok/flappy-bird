/**
 * Mid-boss: the Stag, a beetle like a siege ram, so well armoured that nothing
 * gets through. It follows the ship until its horns drop; from then on it cannot
 * turn. Let it come, leave late, and it ploughs into the soil and slides along
 * with its wing cases sprung open, soft back up.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { aimAtPoint, cry, emit, say, warn } from '../core.js';

const ARRIVE = 3;
const HOLD = 54;
const STAY = 40;
/** It paces the ship for so long, then the horns drop. */
const SIGHT = 1.5;
const DROP = 0.85;
const RAM = { time: 0.75, half: 4.7 };
const STUCK = 4.4;
/** Metres of the rules and the picture for one of the sculpture. */
const SIZE = 1.35;
const HEIGHT = 5 * SIZE;

const part = (name, x, y, z, radius, hp) => ({ name, x: x * SIZE, y: y * SIZE, z: z * SIZE, radius: radius * 1.2, hp, maxHp: hp, open: false, hitFlash: 0, charge: 0 });

function setMode(e, mode) {
  Object.assign(e, { mode, modeT: 0, fired: 0, spot: null });
}

const MODES = {
  /** Over the ship from behind, so low that everything shakes, and down in front of it. */
  arrive(e, state, dt) {
    const u = clamp(e.modeT / ARRIVE, 0, 1);
    e.flying = smoothstep(1, 0.8, u);
    e.x = damp(e.x, 0, 1.5, dt);
    e.y = lerp(25, HEIGHT, smoothstep(0.45, 1, u));
    e.ahead = lerp(-34, HOLD, smoothstep(0, 1, u));
    if (!e.called && u > 0.35) {
      e.called = true;
      cry(state, e, 'call');
    }
    if (u < 1) return;
    emit(state, 'breach', { id: e.id, x: e.x, z: e.z, radius: 5 });
    setMode(e, 'sight');
  },

  /** Paces in front of the ship and scrapes the soil. */
  sight(e, state, dt) {
    const { player } = state;
    e.x = damp(e.x, player.x, 2.6, dt);
    e.ahead = damp(e.ahead, HOLD, 2, dt);
    e.y = damp(e.y, HEIGHT, 4, dt);
    if (e.modeT < SIGHT / state.tuning.fireRate + 0.4) return;
    if (e.t > STAY) {
      setMode(e, 'leave');
      say(state, 'quill', 'It respects you. That is as good as beating it.');
      return;
    }
    e.cycle += 1;
    setMode(e, e.cycle % (state.tuning.fury ? 2 : 3) === 0 ? 'heave' : 'drop');
    cry(state, e, 'threat');
  },

  /** The horns go down: where it points now is where it will go. */
  drop(e, state, dt) {
    const wait = DROP * state.tuning.warning;
    if (!e.spot) {
      e.spot = { x: clamp(state.player.x, -12, 12) };
      warn(state, 'beam', { x: e.spot.x, y: 8, hw: RAM.half, hh: 8, ahead: 30, t: wait + RAM.time * 0.75 });
      say(state, 'tobi', 'Horns down, it cannot turn now! Side step!', { once: 'stag', urgent: true });
    }
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.x = damp(e.x, e.spot.x, 7, dt);
    if (e.modeT < wait) {
      e.ahead = damp(e.ahead, HOLD + 7, 3, dt);
      e.from = e.ahead;
      return;
    }
    const u = clamp((e.modeT - wait) / RAM.time, 0, 1);
    e.ahead = lerp(e.from, 4, u * u);
    if (e.ahead < 11 && Math.abs(e.x - state.player.x) < RAM.half - 0.6 + PLAYER.radius) {
      damagePlayer(state, IMPACT.beam, 'ram');
      e.hit = true;
    }
    if (u < 1) return;
    if (e.hit) {
      // It got what it wanted, tosses its head and trots back.
      e.hit = false;
      setMode(e, 'sight');
      return;
    }
    emit(state, 'breach', { id: e.id, x: e.x, z: e.z, radius: 6 });
    cry(state, e, 'hurt');
    setMode(e, 'stuck');
  },

  /** Slides ahead in a wave of soil, legs in the air, its back bare. */
  stuck(e, state, dt) {
    const u = e.modeT / STUCK;
    e.ahead = damp(e.ahead, 40, 1.7, dt);
    e.x = damp(e.x, clamp(e.x, -9, 9), 2, dt);
    e.y = damp(e.y, HEIGHT - 1, 5, dt) + Math.sin(e.modeT * 11) * 0.03;
    e.split = smoothstep(0, 0.07, u) * smoothstep(1, 0.92, u);
    e.telegraph = 0;
    if (u >= 1) setMode(e, 'sight');
  },

  /** Digs its horns under and throws half the ground at the ship, but not all of it. */
  heave(e, state, dt) {
    const wait = 1.2 * state.tuning.warning;
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.ahead = damp(e.ahead, HOLD, 2, dt);
    if (!e.spot) {
      const side = state.player.x > 0 ? -1 : 1;
      e.spot = { x: side * (3 + state.rng() * 6), y: 5 + state.rng() * 6 };
      warn(state, 'gap', { ...e.spot, hw: 4.2, hh: 3.6, ahead: 32, t: wait + 0.9 });
    }
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      const from = { x: e.x, y: e.y + 4, z: e.z + 7 };
      for (let x = -15; x <= 15; x += 6) {
        for (let y = 2.5; y < 15; y += 4.2) {
          if (Math.abs(x - e.spot.x) < 4.8 && Math.abs(y - e.spot.y) < 4) continue;
          const at = { x: from.x + (x - from.x) * 0.3, y: from.y + (y - from.y) * 0.3, z: from.z };
          state.enemyShots.push({ id: state.nextId++, ...at, ...aimAtPoint(at, state, x, y), life: 5, heavy: true });
        }
      }
      emit(state, 'breach', { id: e.id, x: e.x, z: e.z + 8, radius: 6 });
      emit(state, 'enemyFire', { enemy: e.type, ...from });
    }
    if (e.modeT > wait + 1) setMode(e, 'sight');
  },

  /** Opens its wing cases, properly this time, and flies off over the caps. */
  leave(e, _state, dt) {
    e.flying = damp(e.flying, 1, 4, dt);
    e.telegraph = 0;
    if (e.modeT > 0.6) {
      e.y += (6 + 10 * e.modeT) * dt;
      e.ahead += 26 * dt;
    }
    if (e.modeT > 3.6) e.done = true;
  },
};

export const STAG = {
  hp: 52,
  radius: 6.5,
  score: 3500,
  living: 'insect',
  keep: true,
  create(e) {
    e.parts = [part('caseLeft', -3.1, 3.4, 1.5, 2.6, 14), part('caseRight', 3.1, 3.4, 1.5, 2.6, 14), part('heart', 0, 3.8, 0.5, 2.6, 24)];
    Object.assign(e, { size: SIZE, cycle: 0, ahead: -34, y: 25, split: 0, flying: 1, pace: 0 });
    setMode(e, 'arrive');
  },
  update(e, state, dt) {
    const before = e.x;
    e.modeT += dt;
    MODES[e.mode](e, state, dt);
    if (e.mode !== 'stuck') e.split = damp(e.split, 0, 6, dt);
    if (e.mode !== 'arrive' && e.mode !== 'leave') e.flying = 0;
    const [left, right, heart] = e.parts;
    const bare = e.mode === 'stuck' && e.split > 0.5;
    left.open = bare && left.hp > 0;
    right.open = bare && right.hp > 0;
    // One wing case has to go before the heart shows.
    heart.open = bare && heart.hp > 0 && (left.hp <= 0 || right.hp <= 0);
    e.pace = dt > 0 ? (e.x - before) / dt : 0;
    e.z = state.player.z - e.ahead;
  },
  onPartDown(state) {
    say(state, 'quill', 'The case is off. Aim at the light on its back.', { once: 'stagCase' });
  },
  onDown(state) {
    say(state, 'tobi', 'Grandpa called them gate breakers. Now I see why.', { urgent: true });
  },
  onPlayerDown(_state, e) {
    if (e.mode === 'heave' || e.mode === 'drop') setMode(e, 'sight');
  },
};
