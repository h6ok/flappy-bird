/** Mid-boss: a wide raider with two weapon pods that guard its core. */
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { emit, fireFan, fireShot, say } from './core.js';
import { launchMine } from './enemies.js';

const ARRIVE = 3;
const STAY = 25;
const RAKE_SHOTS = 9;

const part = (name, x, y, z, radius, hp) => ({
  name, x, y, z, radius, hp, maxHp: hp, open: true, hitFlash: 0, charge: 0,
});

const world = (e, p) => ({ x: e.x + p.x, y: e.y + p.y, z: e.z + p.z });

function setMode(e, mode) {
  e.mode = mode;
  e.modeT = 0;
  e.fired = 0;
}

/** A curtain of single shots that sweeps across the ship's height. */
function rake(e, state, pod) {
  const TELEGRAPH = 0.9;
  pod.charge = clamp(e.modeT / TELEGRAPH, 0, 1);
  const due = Math.floor((e.modeT - TELEGRAPH) / 0.1);
  while (e.fired < Math.min(RAKE_SHOTS, due + 1)) {
    const u = e.fired / (RAKE_SHOTS - 1);
    fireShot(state, world(e, pod), { offsetX: lerp(-13, 13, pod.x < 0 ? u : 1 - u), offsetY: Math.sin(u * 9) * 1.2 });
    if (e.fired % 3 === 0) emit(state, 'enemyFire', world(e, pod));
    e.fired += 1;
  }
  if (e.modeT < TELEGRAPH + RAKE_SHOTS * 0.1 + 0.5) return;
  pod.charge = 0;
  setMode(e, 'idle');
}

function fan(e, state) {
  const core = e.parts[2];
  core.charge = clamp(e.modeT / 0.9, 0, 1);
  if (e.modeT > 0.9 && e.fired === 0) {
    e.fired = 1;
    fireFan(state, world(e, core), 5, 4.6, { heavy: true });
  }
  if (e.modeT > 1.5) {
    core.charge = 0;
    setMode(e, 'idle');
  }
}

function mines(e, state) {
  if (e.fired < 3 && e.modeT > 0.3 + e.fired * 0.3) {
    const x = [-8, 8, 0][e.fired] + clamp(state.player.x, -5, 5);
    launchMine(state, { x: e.x, y: e.y - 2, z: e.z }, { x: clamp(x, -13, 13), y: [6, 9, 12][e.fired], ahead: 80 }, 0.8, 3);
    e.fired += 1;
  }
  if (e.modeT > 2) setMode(e, 'idle');
}

export const HARROW = {
  hp: 62,
  radius: 4.2,
  score: 3000,
  keep: true,
  create(e) {
    e.parts = [
      part('podLeft', -8.4, -0.6, 2.2, 2.6, 17),
      part('podRight', 8.4, -0.6, 2.2, 2.6, 17),
      { ...part('core', 0, 0.2, 3.4, 2.5, 28), open: false },
    ];
    e.ahead = -34;
    e.cycle = 0;
    e.harmless = true;
    setMode(e, 'arrive');
  },
  update(e, state, dt) {
    const { player } = state;
    const [left, right, core] = e.parts;
    e.modeT += dt;
    const guarded = left.hp > 0 || right.hp > 0;

    if (e.mode === 'arrive') {
      // Thunders over the canopy from behind.
      const u = smoothstep(0, ARRIVE, e.modeT);
      e.ahead = lerp(-34, 62, u);
      e.y = lerp(27, 10, smoothstep(0.35, 1, e.modeT / ARRIVE));
      e.x = lerp(6, 0, u);
      if (e.modeT >= ARRIVE) setMode(e, 'idle');
    } else if (e.mode === 'leave') {
      e.y += 16 * dt;
      e.ahead += 34 * dt;
      core.open = false;
      if (e.modeT > 3) e.done = true;
    } else {
      e.ahead = damp(e.ahead, 60, 2, dt);
      e.x = damp(e.x, Math.sin(e.t * 0.7) * 6, 2.5, dt);
      e.y = damp(e.y, 9.5 + Math.sin(e.t * 1.1) * 2, 2.5, dt);
      // The core opens while the pods recover, and for good without them.
      core.open = !guarded || e.mode === 'mines' || e.mode === 'fan';
      const fire = state.tuning.fireRate;
      if (e.mode === 'idle' && e.modeT > (guarded ? 0.7 : 0.9) / fire) {
        if (e.t > STAY) {
          setMode(e, 'leave');
          say(state, 'quill', 'It is running. Let it carry the story home.');
        } else {
          e.cycle += 1;
          const pod = e.cycle % 2 ? left : right;
          e.pod = pod.hp > 0 ? pod : pod === left ? right : left;
          if (guarded) setMode(e, e.cycle % 3 === 0 ? 'mines' : 'rake');
          else setMode(e, e.cycle % 3 === 0 ? 'mines' : 'fan');
        }
      } else if (e.mode === 'rake') {
        if (e.pod.hp > 0) rake(e, state, e.pod);
        else setMode(e, 'idle');
      } else if (e.mode === 'mines') mines(e, state);
      else if (e.mode === 'fan') fan(e, state);
    }
    e.z = player.z - e.ahead;
  },
  onPartDown(state, e, down) {
    down.charge = 0;
    if (e.parts[0].hp <= 0 && e.parts[1].hp <= 0) say(state, 'quill', 'Pods gone. Now crack the middle.', { once: 'pods' });
    else say(state, 'tobi', 'One pod down! Get the other!', { once: 'pod' });
  },
  onDown(state) {
    say(state, 'tobi', 'The Harrow is confetti! Drinks on me!', { urgent: true });
  },
  onPlayerDown(_state, e) {
    if (e.mode !== 'arrive' && e.mode !== 'leave') setMode(e, 'idle');
    for (const p of e.parts) p.charge = 0;
  },
};
