/**
 * The Velvet Queen, mother of the brood. Three phases, each with its own organs:
 *
 * 1. the face: her wings fill the sky, and the four eyes on them open in pairs.
 *    She beats out walls of dust, spits, claps her wings and calls her brood.
 * 2. the dark: she shuts her wings and only her gaze is left in the mist. She
 *    stoops out of it. A light that is held up brings her close, throat open.
 * 3. the mother: over her nest, with threads, stoops and all of her brood. Her
 *    heart shows whenever she is not stooping.
 *
 * What the crew says as she arrives, changes and leaves is in `ui/boss-radio.js`.
 * In the end nobody kills her: the lights on her go out, she settles on her
 * young, folds her wings over them and lets the ship pass.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { damagePlayer, dropItem } from '../combat.js';
import { aimAtPoint, cry, emit, fireShot, say, warn } from '../core.js';
import { spawnEnemy } from '../enemies.js';
import { flock } from './groups.js';

/** Metres of the rules and the picture for one of the sculpture. */
const SIZE = 1.35;
const HOVER = { ahead: 54, y: 12.6 };
/** Only her eyes in the mist, then the wings go up. */
const ARRIVE = { stare: 2.6, open: 5.2 };
const PAIN = 2.4;
const STOOP = { warning: 1.4, time: 0.95, half: 4.2 };
/** Seconds of light before she comes for it, and how long she stays there. */
const LURE = { need: 0.3, stay: 3.4, ahead: 40 };
/** After this long she tires, and every hit counts double, so the fight always ends. */
const TIRED = 85;
/** For every ship she has brought down she takes her time, so many seconds more between two attacks. */
const SATED = 1.3;
/** Below this shield, a lost organ of hers leaves a repair ring. */
const NEED = 45;

const ACTS = { 1: ['spit', 'dust', 'clap', 'spit', 'brood'], 3: ['threads', 'stoop', 'spit', 'dust', 'swarm', 'stoop'] };
const FURIOUS = { 1: ['spit', 'clap', 'spit', 'dust', 'brood', 'spit'], 3: ['threads', 'spit', 'stoop', 'dust', 'swarm', 'clap', 'spit', 'stoop'] };
const REST = { 1: 0.7, 3: 0.5 };

const part = (name, x, y, z, radius, hp) => ({ name, x: x * SIZE, y: y * SIZE, z: z * SIZE, radius: radius * 1.15, hp, maxHp: hp, open: false, hitFlash: 0, charge: 0 });
const later = (state, seconds) => seconds * state.tuning.warning;
const mouth = (e, state) => ({ x: e.x, y: e.y - 0.5, z: state.player.z - e.ahead + 7 * SIZE });

function setMode(e, mode) {
  Object.assign(e, { mode, modeT: 0, fired: 0, spot: null });
}

/** Aim one shot of a wall that spreads out from her at x, y. */
function wallShot(state, from, x, y, kind) {
  const at = { x: from.x + (x - from.x) * 0.45, y: from.y + (y - from.y) * 0.45, z: from.z };
  state.enemyShots.push({ id: state.nextId++, ...at, ...aimAtPoint(at, state, x, y), life: 5, heavy: true, ...(kind && { kind }) });
}

/** Attacks from where she hovers: each returns true once it is over. */
const ATTACKS = {
  /** Three or four fans of globs. */
  spit(e, state) {
    const wait = later(state, 0.85);
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    if (e.fired < 3 + state.tuning.volley && e.modeT > wait + e.fired * 0.42) {
      const from = mouth(e, state);
      const count = 3 + (e.fired % 2) + state.tuning.volley;
      for (let i = 0; i < count; i++) fireShot(state, from, { offsetX: (i - (count - 1) / 2) * 5, spread: 0.8, heavy: true, kind: 'spat' });
      emit(state, 'enemyFire', { enemy: e.type, ...from });
      e.fired += 1;
    }
    return e.modeT > wait + 1.6;
  },

  /** One slow beat of the wings sends a wall of dust, open in one marked place. */
  dust(e, state) {
    const wait = later(state, 1.35);
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.beat = Math.sin(Math.PI * smoothstep(0.5, 1.3, e.modeT / wait));
    if (!e.spot) {
      const { x } = state.player;
      e.spot = { x: clamp(x + (state.rng() < 0.5 ? -1 : 1) * (5 + state.rng() * 5), -10, 10), y: 4 + state.rng() * 8 };
      warn(state, 'gap', { ...e.spot, hw: 4.2, hh: 3.4, ahead: 32, t: wait + 0.8 });
    }
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      const from = mouth(e, state);
      for (let x = -15; x <= 15; x += 6) {
        for (let y = 2.5; y < 16; y += 4) if (Math.abs(x - e.spot.x) >= 4.6 || Math.abs(y - e.spot.y) >= 3.8) wallShot(state, from, x, y);
      }
      emit(state, 'spores', { ...from, radius: 12 });
      emit(state, 'enemyFire', { enemy: e.type, ...from });
    }
    return e.modeT > wait + 1.5;
  },

  /** The wings clap together, high or low, and what stood between them is gone. */
  clap(e, state) {
    const wait = later(state, 1.3);
    const TIME = 0.5;
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    e.beat = -smoothstep(0, 0.85, e.modeT / wait) + 2 * smoothstep(wait - 0.08, wait + 0.16, e.modeT) - smoothstep(wait + 0.4, wait + 1.1, e.modeT);
    if (!e.spot) {
      const high = state.player.y > 8.3;
      e.spot = { y: high ? 14.6 : 2 };
      warn(state, 'beam', { x: 0, y: e.spot.y, hw: 26, hh: 5, ahead: 28, t: wait });
    }
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      state.beams.push({ id: state.nextId++, kind: 'horizontal', x: 0, y: e.spot.y, z: state.player.z, hw: 30, hh: 5, hd: 60, t: TIME, from: mouth(e, state), living: true, dust: true });
      for (const x of [-15, 0, 15]) emit(state, 'spores', { x, y: e.spot.y, z: state.player.z - 26, radius: 9 });
    }
    const beam = state.beams[0];
    if (beam) {
      beam.t = wait + TIME - e.modeT;
      beam.z = state.player.z;
      if (beam.t <= 0) state.beams.length = 0;
    }
    return e.modeT > wait + 1.3;
  },

  /** She lifts her head, and they come out of the mist. */
  brood(e, state) {
    const wait = 0.9;
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      callBrood(e, state, 4);
    }
    return e.modeT > wait + 0.8;
  },

  /** All of the brood at once. */
  swarm(e, state) {
    const wait = 1.1;
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    if (!e.fired && e.modeT > wait) {
      e.fired = 1;
      callBrood(e, state, 7);
    }
    return e.modeT > wait + 1.6;
  },

  /** Threads, thrown in upright rows to the left and right of a marked lane. */
  threads(e, state) {
    const wait = later(state, 1.2);
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    if (!e.spot) {
      e.spot = { x: clamp(-state.player.x * 0.6 + (state.rng() - 0.5) * 10, -10, 10) };
      warn(state, 'gap', { x: e.spot.x, y: 8, hw: 3.6, hh: 7, ahead: 32, t: wait + 1.2 });
    }
    if (e.fired < 3 && e.modeT > wait + e.fired * 0.35) {
      const from = mouth(e, state);
      for (let i = 0; i < 4; i++) {
        for (const s of [-1, 1]) wallShot(state, from, e.spot.x + s * (5 + e.fired * 3.4), 2.5 + i * 4, 'silk');
      }
      emit(state, 'enemyFire', { enemy: e.type, ...from });
      e.fired += 1;
    }
    return e.modeT > wait + 1.9;
  },
};

function callBrood(e, state, count) {
  if (state.enemies.filter((other) => other.type === 'moth').length > 5) return;
  e.broods += 1;
  for (const entry of flock(`brood-${e.id}-${e.broods}`, count, { side: e.broods % 2 ? 1 : -1, reward: e.broods % 2 ? 'ring' : 'bomb' })) spawnEnemy(state, entry);
  cry(state, e, 'call');
}

/** One quick fan. */
function snap(e, state) {
  const from = mouth(e, state);
  for (let i = -1; i <= 1; i++) fireShot(state, from, { offsetX: i * 5, spread: 0.6, heavy: true, kind: 'spat' });
  emit(state, 'enemyFire', { enemy: e.type, ...from });
}

function hover(e, state, dt, near = 0) {
  e.ahead = damp(e.ahead, HOVER.ahead - near, 2, dt);
  e.x = damp(e.x, Math.sin(e.t * 0.5) * 5, 1.8, dt);
  e.y = damp(e.y, HOVER.y + Math.sin(e.t * 0.9) * 1.1, 2, dt);
}

const MODES = {
  arrive(e, state) {
    const t = e.modeT;
    const u = smoothstep(ARRIVE.stare, ARRIVE.open, t);
    e.ahead = lerp(88, HOVER.ahead, smoothstep(0.8, ARRIVE.open, t));
    e.x = 0;
    e.y = HOVER.y + 3 - 3 * u;
    e.gaze = smoothstep(0.5, 1.1, t);
    e.dark = 1 - u;
    e.spread = u;
    if (!e.called && t > ARRIVE.stare) {
      e.called = true;
      cry(state, e, 'call');
      emit(state, 'spores', { x: 0, y: e.y, z: state.player.z - e.ahead + 6, radius: 14 });
    }
    if (t < ARRIVE.open + 0.5) return;
    emit(state, 'bossPhase', { id: e.id, phase: 1, x: e.x, y: e.y, z: e.z });
    setMode(e, 'rest');
  },

  rest(e, state, dt) {
    e.telegraph = 0;
    hover(e, state, dt);
    if (e.modeT < REST[e.bossPhase] / state.tuning.fireRate + SATED * e.taken) return;
    const list = (state.tuning.fury ? FURIOUS : ACTS)[e.bossPhase];
    const act = list[e.cycle % list.length];
    e.cycle += 1;
    setMode(e, act);
    cry(state, e, 'threat');
  },

  /** Somewhere in the mist. Her gaze wanders with the ship, and she waits for a light. */
  prowl(e, state, dt) {
    const { player } = state;
    e.telegraph = 0;
    e.ahead = damp(e.ahead, 74, 2, dt);
    e.x = damp(e.x, clamp(-player.x * 0.4 + Math.sin(e.t * 0.9) * 15, -17, 17), 1.6, dt);
    e.y = damp(e.y, 11 + Math.sin(e.t * 1.3) * 3, 1.6, dt);
    if (e.lit > LURE.need) {
      e.stoops = 0;
      setMode(e, 'drawn');
      cry(state, e, 'call');
      return;
    }
    if (e.modeT < 2.2 / state.tuning.fireRate + 0.4 + SATED * e.taken) return;
    if (e.stoops >= (state.tuning.fury ? 2 : 1)) {
      e.stoops = 0;
      setMode(e, 'pant');
    } else {
      e.stoops += 1;
      setMode(e, 'stoop');
      cry(state, e, 'threat');
    }
  },

  /** She hangs before the light, wings half shut, and cannot look away. */
  drawn(e, state, dt) {
    const { player } = state;
    e.x = damp(e.x, player.x + Math.tan(player.yaw) * LURE.ahead * 0.8, 3.2, dt);
    e.y = damp(e.y, clamp(player.y + 1, 9, 13), 3.2, dt);
    e.ahead = damp(e.ahead, LURE.ahead, 3, dt);
    e.telegraph = clamp(e.modeT / later(state, LURE.stay), 0, 1);
    say(state, 'tobi', 'She wants the light! Hold it up, then let go!', { once: 'lure', urgent: true });
    // On hard she spits at whoever holds the light.
    if (state.tuning.fury && !e.fired && e.modeT > 1.5) {
      e.fired = 1;
      snap(e, state);
    }
    if (e.modeT > later(state, LURE.stay)) setMode(e, 'snatch');
  },

  /** The spell breaks: she snaps at the light and is gone into the mist. */
  snatch(e, state, dt) {
    const wait = later(state, 0.75);
    e.telegraph = 1;
    if (!e.fired) {
      e.fired = 1;
      snap(e, state);
    }
    e.ahead = damp(e.ahead, 74, 2.4, dt);
    e.y = damp(e.y, 15, 2, dt);
    if (e.modeT > wait) setMode(e, 'prowl');
  },

  /** Out of breath from hunting. */
  pant(e, state, dt) {
    e.telegraph = 0;
    hover(e, state, dt, 8);
    if (e.modeT > 4.8) setMode(e, 'prowl');
  },

  /** Marks the ship, folds herself into a spear and drops through that spot. */
  stoop(e, state, dt) {
    const wait = later(state, STOOP.warning);
    const { player } = state;
    if (!e.spot) {
      e.spot = { x: clamp(player.x, -12, 12), y: clamp(player.y, 4, 12) };
      warn(state, 'dash', { ...e.spot, hw: STOOP.half, hh: STOOP.half, ahead: 30, t: wait + STOOP.time * 0.7 });
      say(state, 'mara', 'She is diving on you! Get off that spot!', { once: 'stoop', urgent: true });
    }
    e.telegraph = clamp(e.modeT / wait, 0, 1);
    if (e.modeT < wait) {
      e.x = damp(e.x, e.spot.x * 0.5, 2, dt);
      e.y = damp(e.y, 19, 2.6, dt);
      e.ahead = damp(e.ahead, 62, 3, dt);
      e.from = { x: e.x, y: e.y, ahead: e.ahead };
      return;
    }
    const u = (e.modeT - wait) / STOOP.time;
    e.fold = smoothstep(0, 0.25, u);
    e.x = lerp(e.from.x, e.spot.x, Math.min(1, u));
    e.y = u < 1 ? lerp(e.from.y, e.spot.y, u) : e.spot.y + 34 * (u - 1);
    e.ahead = lerp(e.from.ahead, 0, u);
    if (Math.abs(e.ahead) < 6 && Math.hypot(e.x - player.x, e.y - player.y) < STOOP.half - 0.7 + PLAYER.radius) damagePlayer(state, IMPACT.beam, 'ram');
    if (e.ahead > -40) return;
    setMode(e, 'return');
  },

  /** Comes out of the mist far ahead once more. */
  return(e, state, dt) {
    if (e.modeT <= dt * 1.5) Object.assign(e, { ahead: 128, x: -e.x, y: 22, fold: 0, dark: 1 });
    e.telegraph = 0;
    e.ahead = damp(e.ahead, HOVER.ahead + 8, 2.2, dt);
    e.x = damp(e.x, 0, 1.4, dt);
    e.y = damp(e.y, HOVER.y + 2, 2, dt);
    if (e.modeT > 1.5) setMode(e, e.bossPhase === 2 ? 'prowl' : 'rest');
  },

  /** Reels; light breaks out of her where the organ was. */
  pain(e, state, dt) {
    e.telegraph = 0;
    e.fold = damp(e.fold, 0, 5, dt);
    e.ahead = damp(e.ahead, HOVER.ahead + 14, 2, dt);
    e.x = damp(e.x, 0, 2, dt);
    e.y = damp(e.y, HOVER.y - 2, 2, dt) + Math.sin(e.modeT * 17) * 0.05;
    if (e.fired < 5 && e.modeT > e.fired * 0.34) {
      e.fired += 1;
      const spot = (span) => (state.rng() - 0.5) * span;
      emit(state, 'bossBurst', { living: 'insect', x: e.x + spot(20), y: Math.max(2, e.y + spot(9)), z: e.z + 4, radius: 3 });
    }
    if (e.modeT > PAIN) setMode(e, e.bossPhase === 2 ? 'prowl' : 'rest');
  },
};

function enterPhase(state, e, phase) {
  e.bossPhase = phase;
  e.cycle = 0;
  e.stoops = 0;
  state.enemyShots.length = 0;
  state.beams.length = 0;
  state.warnings.length = 0;
  emit(state, 'bossPhase', { id: e.id, phase, x: e.x, y: e.y, z: e.z });
  setMode(e, 'pain');
}

/** The eyes on the wings open in pairs, by turns; what is lost leaves its partner open for good. */
function openParts(e) {
  const [highLeft, highRight, lowLeft, lowRight, throat, heart] = e.parts;
  const calm = !['arrive', 'pain', 'stoop', 'return', 'dying'].includes(e.mode);
  const highDone = highLeft.hp <= 0 && highRight.hp <= 0;
  const lowDone = lowLeft.hp <= 0 && lowRight.hp <= 0;
  const high = lowDone || (!highDone && e.cycle % 4 < 2);
  const face = calm && e.bossPhase === 1;
  highLeft.open = highRight.open = face && high;
  lowLeft.open = lowRight.open = face && !high;
  throat.open = e.bossPhase === 2 && (e.mode === 'drawn' || e.mode === 'pant') && e.ahead < 58;
  heart.open = e.bossPhase === 3 && calm;
  for (const p of e.parts) {
    if (p.hp <= 0) p.open = false;
    p.charge = p.open ? e.telegraph : 0;
  }
}

export const VELVET = {
  hp: 190,
  radius: 7,
  score: 14000,
  living: 'insect',
  keep: true,
  lastBlast: 9,
  create(e) {
    e.parts = [
      part('eyeHighLeft', -12.5, 5.2, 1, 2.8, 17), part('eyeHighRight', 12.5, 5.2, 1, 2.8, 17),
      part('eyeLowLeft', -8.5, -4.6, 1.4, 2.5, 15), part('eyeLowRight', 8.5, -4.6, 1.4, 2.5, 15),
      part('throat', 0, -0.4, 5, 2.7, 42), part('heart', 0, -4, 3.6, 2.8, 84),
    ];
    Object.assign(e, {
      size: SIZE, taken: 0, bossPhase: 1, cycle: 0, stoops: 0, broods: 0, lit: 0, damageTaken: 1, ahead: 88, y: HOVER.y + 3,
      gaze: 0, dark: 1, spread: 0, beat: 0, fold: 0, calm: 0,
    });
    setMode(e, 'arrive');
  },
  update(e, state, dt) {
    e.modeT += dt;
    if (e.damageTaken === 1 && e.t > TIRED) {
      e.damageTaken = 2;
      say(state, 'quill', 'She is tiring. Every shot counts double now.', { urgent: true });
    }
    e.lit = state.player.charge === 1 ? e.lit + dt : 0;
    if (ATTACKS[e.mode]) {
      hover(e, state, dt);
      if (ATTACKS[e.mode](e, state)) setMode(e, 'rest');
    } else MODES[e.mode](e, state, dt);
    if (e.mode !== 'arrive') {
      // In the dark only her gaze is there, until a light or her own hunger brings her out.
      const hidden = e.bossPhase === 2 && ['prowl', 'snatch', 'return'].includes(e.mode);
      e.dark = damp(e.dark, hidden ? 1 : e.mode === 'stoop' && e.bossPhase === 2 ? 0.45 * (1 - e.fold) : 0, hidden ? 2.5 : 5, dt);
      e.spread = damp(e.spread, e.mode === 'drawn' ? 0.55 : e.bossPhase === 2 && hidden ? 0.35 : 1, 3, dt);
      if (e.mode !== 'dust' && e.mode !== 'clap') e.beat = damp(e.beat, 0, 5, dt);
      if (e.mode !== 'stoop') e.fold = damp(e.fold, 0, 5, dt);
      e.gaze = 1;
    }
    openParts(e);
    e.z = state.player.z - e.ahead;
  },
  onPartDown(state, e) {
    // What she took from other ships falls out of her wings, for a pilot in need of it.
    if (state.player.shield < NEED) dropItem(state, 'ring', e);
    const [a, b, c, d, throat] = e.parts;
    if (e.bossPhase === 1 && [a, b, c, d].every((eye) => eye.hp <= 0)) enterPhase(state, e, 2);
    else if (e.bossPhase === 2 && throat.hp <= 0) enterPhase(state, e, 3);
  },
  onPlayerDown(state, e) {
    e.taken += 1;
    if (!['arrive', 'pain', 'dying', 'return'].includes(e.mode) && !(e.mode === 'stoop' && e.fold > 0)) setMode(e, e.bossPhase === 2 ? 'prowl' : 'rest');
  },
  /** She sinks onto her young, folds her wings over them, and the course goes on past her. */
  updateBeaten(e, state, dt) {
    const before = e.modeT - dt;
    const t = e.modeT;
    for (const p of e.parts) p.open = false;
    e.telegraph = 0;
    e.dark = damp(e.dark, 0, 4, dt);
    e.beat = damp(e.beat, 0, 3, dt);
    e.gaze = 1 - smoothstep(3.6, 4.8, t);
    e.calm = smoothstep(1.2, 4.2, t);
    e.fold = damp(e.fold, 0, 4, dt);
    if (t < 3 && Math.floor(before * 2.4) !== Math.floor(t * 2.4)) {
      const p = e.parts[Math.floor(t * 2.4) % e.parts.length];
      emit(state, 'bossBurst', { living: 'insect', x: e.x + p.x, y: Math.max(1, e.y + p.y), z: e.z + p.z, radius: 3 });
    }
    const down = smoothstep(0.8, 4, t);
    e.x = damp(e.x, state.player.x > 0 ? -13 : 13, 0.9, dt);
    e.y = lerp(e.y, 7, down * dt * 2.5);
    // First she keeps ahead of the ship, then she stays where she has settled.
    e.ahead += (5 * (1 - down) - state.speed * smoothstep(5, 7, t)) * dt;
    e.z = state.player.z - e.ahead;
    if (e.ahead < -40) e.done = true;
  },
};
