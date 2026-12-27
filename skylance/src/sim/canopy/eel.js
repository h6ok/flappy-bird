/**
 * Storm eels: a rope of muscle in a hide that no shot gets through. Lightning
 * does. Struck, the eel hangs limp and split open, with its gills alight. If
 * nobody leads the storm into it, it throws itself at the ship again and again.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { cry, emit, fireShot, warn } from '../core.js';

export const EEL_POINTS = 16;
const SPACING = 1.9;
const LIMP = 4.6;
const STAY = 26;
const girth = (u) => 1.5 * smoothstep(-0.25, 0.12, u) * (1 - 0.75 * smoothstep(0.35, 1, u));

function setMode(e, mode) {
  Object.assign(e, { mode, modeT: 0, aim: null, fired: false });
}

export const EEL = {
  hp: 9,
  radius: 2.4,
  rod: 2.2, // a strike this far beside its lane still finds it
  score: 700,
  living: 'storm',
  keep: true,
  create(e) {
    e.parts = [{ name: 'gills', x: 0, y: 0, z: 0.4, radius: 2.1, hp: 9, maxHp: 9, open: false, hitFlash: 0, charge: 0 }];
    e.spine = Array.from({ length: EEL_POINTS }, (_, i) => ({ x: 0, y: 0, z: -i * SPACING, radius: girth(i / (EEL_POINTS - 1)) }));
    Object.assign(e, { ahead: 150, wave: 0, limp: 0, split: 0 });
    e.x = 40 * e.side;
    setMode(e, 'swim');
  },
  struck(state, e) {
    if (e.mode === 'limp') return;
    setMode(e, 'limp');
    cry(state, e, 'hurt');
  },
  onPlayerDown(_state, e) {
    if (e.mode === 'lunge') setMode(e, 'swim');
  },
  update(e, state, dt) {
    const { player } = state;
    const [gills] = e.parts;
    e.modeT += dt;
    const awake = e.mode !== 'limp';
    e.wave += dt * (awake ? 5 : 1.2);
    e.limp = damp(e.limp, awake ? 0 : 1, 6, dt);
    if (e.mode === 'swim') {
      e.telegraph = 0;
      // To and fro in front of the ship, never far from it. When its hair stands on end, it stops.
      const charged = state.bolts.some((b) => b.locked && Math.abs(b.x - e.x) < 6);
      const x = clamp(player.x * 0.4 + Math.sin(e.t * 0.8 + e.phase) * 9 * e.side, -12, 12);
      e.x = damp(e.x, x, charged ? 0.15 : 1.8, dt);
      e.y = damp(e.y, e.baseY + Math.sin(e.t * 1.3) * 2.4, 2.5, dt);
      e.ahead = damp(e.ahead, 56, 1.7, dt);
      if (e.t > STAY) setMode(e, 'leave');
      else if (!state.bolts.length && e.modeT > 3.4 / state.tuning.fireRate + 1.6) setMode(e, 'lunge');
    } else if (e.mode === 'lunge') {
      const wait = 1 * state.tuning.warning;
      if (!e.aim) {
        const { x, y } = player;
        e.aim = { x, y };
        warn(state, 'dash', { x, y, hw: 2.6, hh: 2.6, ahead: 28, t: wait + 0.5 });
        cry(state, e, 'threat');
      }
      e.telegraph = clamp(e.modeT / wait, 0, 1);
      if (e.modeT < wait) {
        e.ahead = damp(e.ahead, 66, 3, dt);
        e.x = damp(e.x, e.aim.x, 3, dt);
        e.y = damp(e.y, e.aim.y + 2, 3, dt);
      } else {
        e.ahead -= 92 * dt * smoothstep(0, 0.2, e.modeT - wait);
        e.x = damp(e.x, e.aim.x, 6, dt);
        e.y = damp(e.y, e.aim.y, 6, dt);
        if (!e.fired && e.ahead < 6) {
          e.fired = true;
          if (Math.hypot(e.x - player.x, e.y - player.y) < 1.7 + PLAYER.radius) damagePlayer(state, IMPACT.enemy, 'enemy');
        }
        // Over the ship, round, and back to where it was.
        if (e.ahead < 6) e.y += 60 * dt;
        if (e.ahead < -44) {
          e.x = (player.x > 0 ? -1 : 1) * 34;
          e.y = 20;
          e.ahead = 96;
          e.fresh = true;
          setMode(e, 'swim');
        }
      }
    } else if (e.mode === 'limp') {
      e.telegraph = 0;
      e.ahead = damp(e.ahead, 44, 1.6, dt);
      e.x = damp(e.x, clamp(e.x, -10, 10), 2, dt);
      e.y = damp(e.y, 7 + Math.sin(e.t * 0.9), 1.5, dt);
      if (e.modeT > LIMP) {
        setMode(e, 'swim');
        // It comes to, and shakes the rest of the charge off.
        for (const x of [-4, 0, 4]) fireShot(state, e, { offsetX: x, spread: 0.6, kind: 'spark' });
        emit(state, 'enemyFire', { enemy: e.type, x: e.x, y: e.y, z: e.z });
      }
    } else {
      e.y += (4 + 9 * e.modeT) * dt;
      e.ahead += 26 * dt;
      if (e.modeT > 4) e.done = true;
    }
    e.split = damp(e.split, e.mode === 'limp' ? smoothstep(LIMP, LIMP - 0.5, e.modeT) : 0, 9, dt);
    gills.open = e.mode === 'limp' && e.modeT > 0.15 && gills.hp > 0;
    gills.charge = gills.open ? 0.5 : 0;
    // The body swings behind the head; limp, it hangs.
    for (let i = 1; i < EEL_POINTS; i++) {
      const p = e.spine[i];
      const u = i / (EEL_POINTS - 1);
      p.x = Math.sin(e.wave - i * 0.55) * 2.9 * smoothstep(0, 0.4, u) * (1 - 0.7 * e.limp);
      p.y = Math.cos(e.wave * 0.7 - i * 0.4) * 1.3 * u * (1 - e.limp) - e.limp * i * 0.75;
      p.z = -i * SPACING * (1 - 0.45 * e.limp);
    }
    e.z = player.z - e.ahead;
  },
};
