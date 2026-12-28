/**
 * Mid-boss: the Mantle, a ray as wide as the course, older than the lamps. It
 * lies above the ship like a lid. Its back is grown over with horn, and nothing
 * but lightning splits that: first over the left and the right wing, then over
 * the maw. The storm aims at the ship, so the ship has to show it the way.
 */
import { clamp, damp, smoothstep } from '../../core/math.js';
import { cry, emit, say } from '../core.js';
import { blade, healParts, setMode, sparks, wall } from './attacks.js';
import { spawnEnemy } from '../enemies.js';
import { HALF, callBolt } from './lightning.js';

const ARRIVE = 4.2;
const HOLD = { ahead: 60, y: 14 };
const STAY = 33;
const OPEN = 5.6;
const REST = 0.9;
const BOLTS = 2.2;
const ACTS = ['sparks', 'beat', 'sparks', 'tail'];

const part = (name, x, y, z, radius, hp) => ({ name, x, y, z, radius, hp, maxHp: hp, open: false, openFor: 0, hitFlash: 0, charge: 0 });
const mouth = (e) => ({ x: e.x, y: e.y - 2, z: e.z + 8 });

const ATTACKS = {
  sparks: (e, state) => sparks(e, state, mouth(e), 2),
  /** One great beat of the wings: wind from one side, and what it carries. */
  beat: (e, state) => wall(e, state, mouth(e), true),
  tail: (e, state) => blade(e, state, mouth(e), false),
};

/** What it does in every mode: heal, and lie in the wind. */
function settle(e, state, dt, before) {
  healParts(e, dt);
  e.tilt = damp(e.tilt, 0, 0.7, dt);
  e.flap = damp(e.flap, e.mode === 'beat' ? Math.sin(Math.min(1, e.modeT / 1.6) * Math.PI) : 0, 5, dt);
  e.bank = damp(e.bank, dt > 0 ? clamp((e.x - before) / dt / 14, -1, 1) : 0, 3, dt);
  e.z = state.player.z - e.ahead;
}

export const MANTLE = {
  hp: 36,
  radius: 5.5,
  rod: 13,
  score: 4000,
  living: 'storm',
  keep: true,
  create(e) {
    e.parts = [part('ventLeft', -9, -1.6, 3, 2.7, 9), part('ventRight', 9, -1.6, 3, 2.7, 9), part('maw', 0, -2.6, 6.5, 2.9, 18)];
    Object.assign(e, { ahead: -46, y: 24, cycle: 0, boltIn: 2, missed: 0, tilt: 0, flap: 0, bank: 0 });
    setMode(e, 'arrive');
  },
  /** Only what the strike comes down on splits. */
  struck(state, e, bolt) {
    const x = (bolt?.x ?? e.x) - e.x;
    const [left, right, maw] = e.parts;
    const bare = left.hp <= 0 && right.hp <= 0;
    const near = e.parts.filter((p) => p.hp > 0 && (p !== maw || bare)).find((p) => Math.abs(p.x - x) < HALF + 1.4 + (p === maw ? 2 : 0));
    if (!near) {
      e.missed += 1;
      return;
    }
    e.missed = 0;
    near.openFor = OPEN;
    e.boltIn = OPEN + 0.6;
    e.tilt = Math.sign(near.x);
    if (ATTACKS[e.mode] && state.beams.length === 0) setMode(e, 'rest');
    cry(state, e, 'hurt');
    if (e.dream) return;
    say(state, 'quill', 'It is split open! Now shoot, before it heals!', { once: 'split', urgent: true });
  },
  update(e, state, dt) {
    const before = e.x;
    e.modeT += dt;
    if (e.mode === 'arrive') {
      const u = clamp(e.modeT / ARRIVE, 0, 1);
      // Over the ship from behind, slowly: it takes a while until all of it is past.
      e.x = damp(e.x, 0, 1, dt);
      e.y = 25 + (HOLD.y - 25) * smoothstep(0.35, 1, u);
      e.ahead = -46 + (HOLD.ahead + 46) * smoothstep(0, 1, u);
      if (!e.called && u > 0.2) {
        e.called = true;
        cry(state, e, 'call');
        emit(state, 'loom', { id: e.id, radius: 12, seconds: 3 });
      }
      if (u === 1) setMode(e, 'rest');
    } else if (e.mode === 'leave') {
      e.telegraph = 0;
      e.y += (3 + 7 * e.modeT) * dt;
      e.ahead += 24 * dt;
      if (e.modeT > 4.5) e.done = true;
    } else {
      if (!state.bolts.length) e.x = damp(e.x, Math.sin(e.t * 0.42) * 4, 1.2, dt); // else it lies still and waits for the strike
      e.y = damp(e.y, HOLD.y + Math.sin(e.t * 0.8) * 0.9, 1.6, dt);
      e.ahead = damp(e.ahead, HOLD.ahead, 1.6, dt);
      const open = e.parts.some((p) => p.open);
      if (e.mode === 'rest') {
        e.telegraph = 0;
        if (e.t > STAY && !open) {
          setMode(e, 'leave');
          say(state, 'mara', 'It is climbing. Even that one wants to be away.');
        } else if (e.modeT > REST / state.tuning.fireRate + (open ? 1.6 : 0)) {
          setMode(e, ACTS[e.cycle++ % ACTS.length]);
          cry(state, e, 'threat');
        }
      } else if (ATTACKS[e.mode](e, state)) setMode(e, 'rest');
      if (!open && !state.bolts.length) e.boltIn -= dt;
      if (e.boltIn <= 0 && e.mode !== 'tail' && e.mode !== 'beat' && e.mode !== 'leave') {
        e.boltIn = BOLTS;
        // Its own charge finds the way at last, if nobody shows it.
        const next = e.parts.find((p) => p.hp > 0);
        if (e.dream) {
          // There is no storm in a dream, but a lamp hangs below it.
          e.boltIn = 5.5;
          spawnEnemy(state, { type: 'beacon', x: e.x + next.x, y: 5.5, path: 'drift' });
          return settle(e, state, dt, before);
        }
        callBolt(state, e.missed >= 1 ? { x: e.x + next.x } : {});
        say(state, 'mara', 'Stand under a wing, then get out of the lane!', { once: 'lead', urgent: true });
      }
    }
    settle(e, state, dt, before);
  },
  onPartDown(_state, e) {
    e.boltIn = 0.8;
  },
  onDown(state, e) {
    state.bolts.length = 0;
    if (e.dream) return;
    say(state, 'tobi', 'We just threw the weather at something. I love this.', { urgent: true });
  },
  onPlayerDown(_state, e) {
    if (ATTACKS[e.mode]) setMode(e, 'rest');
  },
};
