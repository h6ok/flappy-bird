/**
 * Undertow, the serpent under the reef. It never holds still for long; every
 * phase bares other organs, always just when it attacks:
 *
 * 1. gills: it stands up out of the sea, spits, roars and strikes. The frills
 *    rise before an attack and bare the lanterns under them.
 * 2. heart lights: it winds round the course, spits from the ring, draws it
 *    tight to one side and lets the coils rush over the ship.
 * 3. throat: it sweeps the course with its breath and charges down one half of
 *    it with open jaws, all 190 metres of it.
 *
 * What the crew says as it arrives, changes and leaves is in `ui/boss-radio.js`.
 * In the end nobody kills it: its lights go out, it calms down and swims home.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { damagePlayer } from '../combat.js';
import { aimAtPoint, cry, emit, fireShot, say, warn } from '../core.js';
import { HEARTS, bodyKeys, coast, createSpine, createTrack, keyAt, layTrack, threadBody } from './serpent.js';

const part = (name, radius, hp) => ({ name, x: 0, y: 0, z: 0, radius, hp, maxHp: hp, open: false, hitFlash: 0, charge: 0 });

const LEAP_SPEED = 50;
const REAR = { ahead: 39, y: 13, rise: 2.3 };
/** Before it shows itself its shadow passes under the ship, stops ahead, and looks. */
const STALK = { depth: -6.5, ahead: 78, speed: 95, still: 1.9 };
const DIVE_SPEED = 62;
/** The coils: an oval tube around the course. `tight` and `aside` are how it closes for the rush. */
const COIL = { x: 21, y: 18, middle: 9.5, near: 36, pitch: 25, turns: 2.15, speed: 104, tight: 0.88, aside: 9.5 };
const RUSH = { warning: 1.7, speed: 50 };
const CHARGE = { x: 10.8, y: 8.5, warning: 1.6, speed: 104 };
/** After this long it tires, and every hit counts double, so the fight always ends. */
const TIRED = 85;

/** What it does while it stands, by phase; on hard it does more of it. */
const ACTS = { 1: ['spit', 'strike', 'roar'], 3: ['breath', 'spit', 'breath'] };
const FURIOUS = { 1: ['spit', 'strike', 'spit', 'roar'], 3: ['breath', 'roar', 'breath', 'spit'] };
/** The order in which it comes up, by phase. */
const ROUNDS = { 1: ['rear', 'leap'], 2: ['coil', 'leap'], 3: ['rear', 'charge'] };
const REST = { 1: 0.75, 2: 0.8, 3: 0.6 };

function setMode(e, state, mode) {
  e.mode = mode;
  e.modeT = 0;
  e.act = null;
  e.reach = null;
  e.restT = 0;
  e.telegraph = 0;
  if (mode !== 'rush' && mode !== 'sink') e.coiled = mode === 'coil';
  for (const p of e.parts) p.charge = 0;
  MODES[mode].enter(e, state);
}

/** Tell the camera and the water when the head breaks the surface. */
function surface(state, e, before) {
  if (before < 0 === e.y < 0 || e.modeT < 0.05) return; // a new mode may start somewhere else
  // Winding round the course it goes in and out several times: that is one moment, not many.
  if (e.mode === 'rush' || e.mode === 'sink' || (e.mode === 'coil' && e.modeT > 2)) return;
  emit(state, e.y >= 0 ? 'breach' : 'dive', { id: e.id, x: e.x, z: state.player.z - e.ahead, radius: 6 });
}

/** Nothing of it shows any more, so it may come up anywhere. */
const submerged = (e) => e.spine.every((p) => e.y + p.y < -p.radius - 2 || e.ahead - p.z < -30);
const mouth = (e, state) => ({ x: e.x, y: e.y - 1.2, z: state.player.z - e.ahead + 8 });

/* ---------- attacks: each returns true once it is over ---------- */

const later = (state, seconds) => seconds * state.tuning.warning;

const ATTACKS = {
  /** A bulge runs up the neck, then globs fly in fans. */
  spit(e, act, state) {
    const wait = later(state, 0.85);
    e.telegraph = clamp(act.t / wait, 0, 1);
    const volleys = e.bossPhase === 2 ? 2 : 3;
    if (act.fired < volleys && act.t > wait + act.fired * 0.45) {
      const count = (e.bossPhase === 2 ? 1 + act.fired % 2 : act.fired % 2 ? 4 : 3) + state.tuning.volley;
      const from = mouth(e, state);
      for (let i = 0; i < count; i++) fireShot(state, from, { offsetX: (i - (count - 1) / 2) * 5, spread: 0.8, heavy: true, kind: 'spat' });
      emit(state, 'enemyFire', { enemy: e.type, ...from });
      act.fired += 1;
    }
    return act.t > wait + 1.6;
  },

  /** A roar that throws a wall of globs, open in one marked place. */
  roar(e, act, state) {
    const wait = later(state, 1.3);
    e.telegraph = clamp(act.t / wait, 0, 1);
    if (!act.gap) {
      const { x } = state.player;
      act.gap = { x: clamp(x + (state.rng() < 0.5 ? -1 : 1) * (5 + state.rng() * 5), -10, 10), y: 4 + state.rng() * 8 };
      warn(state, 'gap', { ...act.gap, hw: 4.2, hh: 3.4, ahead: 32, t: wait + 0.8 });
    }
    if (!act.fired && act.t > wait) {
      act.fired = 1;
      const from = mouth(e, state);
      for (let x = -15; x <= 15; x += 6) {
        for (let y = 2.5; y < 16; y += 4) {
          if (Math.abs(x - act.gap.x) < 4.6 && Math.abs(y - act.gap.y) < 3.8) continue;
          const at = { x: from.x + (x - from.x) * 0.4, y: from.y + (y - from.y) * 0.4, z: from.z };
          state.enemyShots.push({ id: state.nextId++, ...at, ...aimAtPoint(at, state, x, y), life: 5, heavy: true, kind: 'spat' });
        }
      }
      emit(state, 'enemyFire', { enemy: e.type, ...from });
    }
    return act.t > wait + 1.5;
  },

  /** Draws back its neck, then the head darts at the marked spot. */
  strike(e, act, state, dt) {
    const wait = later(state, 1.15);
    e.telegraph = clamp(act.t / wait, 0, 1);
    if (!act.at) {
      const { x, y } = state.player;
      act.at = { x: clamp(x, -11, 11), y: clamp(y, 4.5, 12) };
      warn(state, 'dash', { ...act.at, hw: 4, hh: 4, ahead: 30, t: wait + 0.25 });
    }
    const out = smoothstep(wait, wait + 0.3, act.t) * smoothstep(wait + 1.7, wait + 0.75, act.t);
    e.reach = { ...act.at, back: 9 * e.telegraph * (1 - smoothstep(wait, wait + 0.2, act.t)), out };
    if (act.t < wait + 1.7) return false;
    e.reach = null;
    return true;
  },

  /** Light pours out of the throat and sweeps over the marked two thirds of the course. */
  breath(e, act, state) {
    const wait = later(state, 1.5);
    const TIME = 1.8;
    e.telegraph = clamp(act.t / wait, 0, 1);
    const upright = act.upright ??= state.rng() < 0.6;
    if (!act.from) {
      const side = state.rng() < 0.5 ? -1 : 1;
      if (upright) [act.from, act.to] = [{ x: side * 17, y: 9 }, { x: side * -2.5, y: 9 }];
      else [act.from, act.to] = [{ x: 0, y: side > 0 ? 18 : 0 }, { x: 0, y: 8.2 }];
      const [hw, hh] = upright ? [1.3, 14] : [30, 0.8];
      act.size = { hw, hh };
      warn(state, 'beam', {
        x: (act.from.x + act.to.x) / 2, y: (act.from.y + act.to.y) / 2,
        hw: Math.abs(act.from.x - act.to.x) / 2 + hw, hh: Math.abs(act.from.y - act.to.y) / 2 + hh, ahead: 26, t: wait,
      });
    }
    const u = (act.t - wait) / TIME;
    if (u < 0) return false;
    const s = smoothstep(0, 1, u);
    const from = mouth(e, state);
    if (!act.fired) {
      act.fired = 1;
      state.beams.push({ id: state.nextId++, kind: upright ? 'vertical' : 'horizontal', x: 0, y: 0, z: 0, ...act.size, hd: 60, t: TIME, from });
      emit(state, 'beam', from);
    }
    const beam = state.beams[0];
    if (!beam || u >= 1) {
      state.beams.length = 0;
      return act.t > wait + TIME + 0.5;
    }
    Object.assign(beam, { x: lerp(act.from.x, act.to.x, s), y: lerp(act.from.y, act.to.y, s), z: state.player.z, t: (1 - u) * TIME, from });
    return false;
  },
};

/** Attack after attack from `list`, with a rest before each; true once all are through. */
function fight(e, state, dt, list) {
  if (!e.act) {
    e.restT += dt;
    e.telegraph = 0;
    if (e.restT < REST[e.bossPhase] / state.tuning.fireRate) return false;
    if (e.acts >= list.length) return true;
    e.act = { name: list[e.acts], t: 0, fired: 0 };
    cry(state, e, 'threat');
  }
  e.act.t += dt;
  if (ATTACKS[e.act.name](e, e.act, state, dt)) {
    e.act = null;
    e.restT = 0;
    e.acts += 1;
  }
  return false;
}

function dropAttack(e, pause) {
  e.act = null;
  e.reach = null;
  e.telegraph = 0;
  e.restT = -pause;
}

/* ---------- where its body goes: each returns true once it has gone under ---------- */

const acts = (e, state) => (state.tuning.fury ? FURIOUS : ACTS)[e.bossPhase];

const MODES = {
  /** A shadow as long as the picture is deep, two eyes in the dark water, and nothing else. */
  stalk: {
    enter(e, state) {
      const x = state.player.x * 0.5;
      const keys = [];
      for (let i = 0; i <= 14; i++) keys.push([x + Math.sin(i * 1.1) * (i > 12 ? 1 : 5), STALK.depth, -320 + i * (320 + STALK.ahead) / 14]);
      layTrack(e.track, keys);
      e.from = e.track.length - STALK.ahead - 40;
    },
    update(e) {
      const way = e.track.length - e.from;
      const s = coast(e.modeT, STALK.speed, way);
      threadBody(e, e.track, e.from + s);
      e.gaze = smoothstep(way - 12, way, s);
      if (e.gaze === 1) e.watched = (e.watched ?? e.modeT);
      e.sunk = e.watched ? smoothstep(e.watched + STALK.still, e.watched + STALK.still + 0.5, e.modeT) : 0;
      return e.sunk === 1;
    },
  },

  /** Out of the sea on one side, over the course and into the sea on the other, dripping globs. */
  leap: {
    enter(e) {
      const s = (e.side = -e.side);
      layTrack(e.track, [
        [-128 * s, -34, 150], [-92 * s, -34, 128], [-58 * s, -22, 104], [-37 * s, 3, 88], [-19 * s, 23, 76], [0, 30, 68],
        [18 * s, 22, 62], [33 * s, 2, 58], [45 * s, -20, 56], [66 * s, -40, 62], [120 * s, -46, 90], [190 * s, -46, 140], [300 * s, -46, 200],
      ]);
      e.from = 82;
      e.fired = 0;
    },
    update(e, state) {
      threadBody(e, e.track, e.from + LEAP_SPEED * e.modeT);
      e.gaze = 0.4 * smoothstep(-5, 20, e.y);
      e.jaw = smoothstep(4, 22, e.y);
      e.frill = e.jaw;
      const { fireRate } = state.tuning;
      if (e.called && e.fired < 5 * fireRate && e.modeT > 2 + (e.fired * 0.5) / fireRate) {
        // From the top of the arch.
        const p = e.spine.reduce((a, b) => (b.y > a.y ? b : a));
        fireShot(state, { x: e.x + p.x, y: e.y + p.y - 4, z: state.player.z - e.ahead + p.z }, { spread: 4, heavy: true, kind: 'spat' });
        e.fired += 1;
      }
      return e.modeT > 3 && submerged(e);
    },
  },

  /** Stands up out of the water like a cobra, loops of its body behind it. */
  rear: {
    enter(e, state) {
      e.stand = clamp(state.player.x * 0.6, -8, 8);
    },
    update(e, state, dt) {
      const { modeT: t } = e;
      const up = smoothstep(0, 1, t / REAR.rise);
      e.stand = damp(e.stand, clamp(state.player.x * 0.5, -7, 7), 0.8, dt);
      // It stands nearly still and stares; only what it does is sudden.
      let x = e.stand + Math.sin(t * 0.8) * 1.5;
      let y = lerp(-26, REAR.y + 3.5 * Math.sin(up * Math.PI), up) + Math.sin(t * 1.25) * 0.6 * up;
      let ahead = REAR.ahead + Math.sin(t * 0.55) * 1.5;
      const foot = [x * 0.35, y - 11, ahead + 20.5];
      const neck = [[x * 0.7, y - 1.2, ahead + 16], [x * 0.92, y + 1.6, ahead + 8]];
      if (e.reach) {
        const { back, out } = e.reach;
        x = lerp(x, e.reach.x, Math.max(out, back / 12));
        y = lerp(y, e.reach.y, out) + back * 0.35;
        ahead = lerp(ahead, 5, out) + back;
        // The neck stretches out between the head and where it stands.
        neck.forEach((key, i) => {
          const share = i ? 0.28 : 0.62;
          key[0] = lerp(key[0], lerp(x, foot[0], share), out);
          key[1] = lerp(key[1] + back * 0.4, lerp(y, foot[1], share) + 3, out);
          key[2] = lerp(key[2] + back, lerp(ahead, foot[2], share), out);
        });
      }
      const sink = (1 - up) * 24;
      const keys = [];
      // The rest of it loops through the water, waves running towards the tail.
      for (let j = 12; j >= 0; j--) {
        const wide = 12 + 34 * smoothstep(0, 5, j);
        keys.push([Math.sin(j * 0.62 + 0.5) * wide * e.side, -7 + 15 * smoothstep(0, 2, j) * Math.sin(j * 1.5 - t * 0.9) - sink, REAR.ahead + 30 + j * 5.5]);
      }
      keys.push([0, foot[1] - 13, foot[2] + 3.5], foot, ...neck, [x, y, ahead]);
      layTrack(e.track, keys);
      threadBody(e, e.track, e.track.length);
      e.gaze = smoothstep(0.5, 0.9, up);
      const over = t > REAR.rise && fight(e, state, dt, acts(e, state));
      const name = e.act?.name;
      const wide = name === 'strike' ? smoothstep(0.5, 1, e.telegraph) : name ? smoothstep(0.1, 0.7, e.telegraph) : 0;
      // It bares its gills before an attack, and is slow to cover them again.
      e.frill = damp(e.frill, name || e.restT < 0.5 && e.acts ? 1 : 0.15, name ? 9 : 4, dt);
      e.jaw = damp(e.jaw, Math.max(wide, 0.08), 9, dt);
      if (over) setMode(e, state, 'dive');
      return false;
    },
  },

  /** Head first past the ship and under it, the whole body after it. */
  dive: {
    enter(e, state) {
      const { x, y, ahead } = e;
      const away = state.player.x > x ? -1 : 1; // not on top of the ship
      const body = bodyKeys(e);
      layTrack(e.track, [
        ...body,
        [x + away * 3, y + 6, ahead - 8], [x + away * 8, y + 3, ahead - 17], [x + away * 12, y - 13, ahead - 22], [x + away * 14, -32, ahead - 18],
        [x + away * 12, -46, ahead + 10], [x, -46, ahead + 80], [0, -46, ahead + 160], [0, -46, ahead + 260],
      ]);
      e.from = keyAt(e.track, body.length - 1);
    },
    update(e) {
      threadBody(e, e.track, e.from + DIVE_SPEED * (e.modeT - 0.6 * (1 - Math.exp(-e.modeT / 0.6))));
      e.gaze = smoothstep(0.9, 0.1, e.modeT);
      e.jaw = 0.3 * smoothstep(1.2, 0.4, e.modeT);
      e.frill = smoothstep(1, 0.2, e.modeT) * 0.4;
      return e.modeT > 2 && submerged(e);
    },
  },

  /** Winds itself round the course from far ahead; its head comes last and looks in. */
  coil: {
    enter(e, state) {
      const { turns, pitch, near, middle } = COIL;
      const s = e.side;
      const last = Math.PI * 0.2; // ends up at the side, above the middle
      const first = last - turns * Math.PI * 2;
      const steps = Math.round(turns * 12);
      const keys = [];
      for (let i = 3; i > 0; i--) keys.push([Math.cos(first) * COIL.x * s, -10 - i * 14, near + pitch * turns + i * 26]);
      for (let i = 0; i <= steps; i++) {
        const left = 1 - i / steps;
        const a = last - left * turns * Math.PI * 2;
        keys.push([Math.cos(a) * COIL.x * s, middle + Math.sin(a) * COIL.y, near + pitch * turns * left]);
      }
      // From the ring it bends inwards, so that the head hangs where even a narrow picture shows it.
      keys.push([11.5 * s, 20, near - 4], [6.5 * s, 16, near - 5]);
      layTrack(e.track, keys);
      e.from = 0;
      emit(state, 'coil', { id: e.id, radius: 6, seconds: 9 });
    },
    update(e, state, dt) {
      const { length } = e.track;
      const along = coast(e.modeT, COIL.speed, length);
      const held = smoothstep(length - 30, length, along);
      if (held === 1) e.from += dt;
      e.held = held;
      e.wheel = 0.35 * Math.sin(e.from * 0.8) * e.side;
      e.along = along;
      threadBody(e, e.track, along, (p) => wheel(p, e.wheel));
      e.gaze = held;
      const over = held === 1 && fight(e, state, dt, state.tuning.fury ? ['spit', 'spit', 'spit'] : ['spit', 'spit']);
      e.jaw = damp(e.jaw, e.act ? smoothstep(0.1, 0.7, e.telegraph) : 0.1, 9, dt);
      e.frill = held * 0.6;
      if (over) setMode(e, state, 'rush');
      return false;
    },
  },

  /** The ring draws tight towards one side, then the coils rush over the ship. */
  rush: {
    enter(e, state) {
      const { x } = state.player;
      e.aside = COIL.aside * (x > 0 ? -1 : 1);
      e.warned = later(state, RUSH.warning);
      const passing = (COIL.near + COIL.pitch * COIL.turns * 0.8) / RUSH.speed;
      warn(state, 'gap', { x: e.aside * 0.62, y: 8.5, hw: 6.2, hh: 5.6, ahead: 26, t: e.warned + passing });
      say(state, 'mara', 'The ring is closing! Stay in the marked gap!', { once: 'rush', urgent: true });
      cry(state, e, 'threat');
    },
    update(e) {
      const close = smoothstep(0, e.warned * 0.8, e.modeT);
      const shift = -RUSH.speed * Math.max(0, e.modeT - e.warned);
      const k = lerp(1, COIL.tight, close);
      // The head draws back into the ring, out of the way.
      threadBody(e, e.track, e.along - 30 * close, (p) => wheel(p, e.wheel + e.modeT * 0.25 * e.side, k, e.aside * close, shift));
      e.telegraph = close * (shift < 0 ? 0 : 1);
      e.gaze = 1 - close;
      e.jaw = 0.5;
      e.frill = 1;
      return submerged(e);
    },
  },

  /** Down one half of the course with open jaws, and then the whole length of it. */
  charge: {
    enter(e, state) {
      const s = state.player.x < 0 ? -1 : 1;
      const x = CHARGE.x * s;
      layTrack(e.track, [
        [x * 1.2, -46, 330], [x * 1.2, -46, 250], [x, -40, 190], [x, -14, 152], [x, 7, 128], [x, CHARGE.y + 2, 106], [x, CHARGE.y, 80], [x, CHARGE.y, 40],
        [x, CHARGE.y, 0], [x, CHARGE.y, -40], [x * 1.3, 2, -80], [x * 1.6, -24, -130], [x * 1.6, -40, -200], [x * 1.6, -40, -300], [x * 1.6, -40, -400],
      ]);
      e.along = keyAt(e.track, 3);
      e.speed = 26;
      e.warned = later(state, CHARGE.warning);
      warn(state, 'lane', { x: x * 0.92, y: 8.5, hw: 7, hh: 9.5, ahead: 30, t: e.warned + 2.9 });
      say(state, 'mara', 'It is charging! Take the other side!', { once: 'charge', urgent: true });
      cry(state, e, 'threat');
    },
    update(e, state, dt) {
      e.speed = damp(e.speed, e.modeT < e.warned ? 14 : CHARGE.speed, 3.5, dt);
      e.along += e.speed * dt;
      threadBody(e, e.track, e.along);
      e.telegraph = clamp(e.modeT / e.warned, 0, 1);
      e.gaze = 0.5 * smoothstep(60, 100, e.ahead);
      e.jaw = damp(e.jaw, 1, 4, dt);
      e.frill = e.jaw;
      return e.modeT > e.warned + 1 && submerged(e);
    },
  },

  /** Writhes and lets itself sink, from wherever it is. */
  sink: {
    enter(e, state) {
      e.pain = 1;
      e.fired = 0;
      cry(state, e, 'call');
    },
    update(e, state, dt) {
      const t = e.modeT;
      e.y -= (1.5 + 16 * smoothstep(0.7, 2.4, t)) * dt;
      if (e.fired < 6 && t > e.fired * 0.3) {
        // Light bursts out along the body, one place after the other.
        const p = e.spine[Math.min(e.spine.length - 1, 2 + e.fired * 4)];
        emit(state, 'bossBurst', { living: true, x: e.x + p.x, y: Math.max(1, e.y + p.y), z: state.player.z - e.ahead + p.z, radius: 3 });
        e.fired += 1;
      }
      e.pain = smoothstep(2.6, 1.2, t);
      e.jaw = damp(e.jaw, 0.7 * e.pain, 6, dt);
      e.frill = damp(e.frill, 0.5, 4, dt);
      return submerged(e);
    },
  },
};

/** Turn a point about the middle of the coils, draw them tight and move them. */
function wheel(p, angle, tight = 1, aside = 0, shift = 0) {
  const x = p.x / COIL.x;
  const y = (p.y - COIL.middle) / COIL.y;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  p.x = aside + (x * c - y * s) * COIL.x * tight;
  p.y = COIL.middle + (x * s + y * c) * COIL.y * tight;
  p.ahead += shift;
}

/** Organs sit on the body, wherever that is just now, and are bare only at times. */
function placeParts(e) {
  const [left, right, ...rest] = e.parts;
  const throat = rest.pop();
  // As the head looks at the ship its gills are to the left and right of it.
  Object.assign(left, { x: -4, y: -1.1, z: -1 });
  Object.assign(right, { x: 4, y: -1.1, z: -1 });
  Object.assign(throat, { x: 0, y: -1.3, z: 4.5 });
  HEARTS.forEach((at, i) => Object.assign(rest[i], { x: e.spine[at].x, y: e.spine[at].y, z: e.spine[at].z }));
  const { mode, bossPhase: phase } = e;
  left.open = right.open = phase === 1 && mode === 'rear' && e.frill > 0.5;
  const bare = phase === 2 && (mode === 'coil' || mode === 'rush' || mode === 'leap');
  for (const heart of rest) heart.open = bare && e.y + heart.y > 0;
  throat.open = phase === 3 && (mode === 'rear' || mode === 'charge') && e.jaw > 0.35;
  for (const p of e.parts) {
    if (p.hp <= 0) p.open = false;
    p.charge = p.open ? e.telegraph : 0;
  }
}

/** Its body is as solid as a rock face. */
function touch(e, state) {
  const { player } = state;
  if (e.mode === 'stalk' || (e.ahead > 60 && e.mode === 'rear')) return;
  for (const p of e.spine) {
    if (Math.hypot(e.x + p.x - player.x, e.y + p.y - player.y, e.z + p.z - player.z) < p.radius * 0.92 + PLAYER.radius) {
      damagePlayer(state, IMPACT.ram, 'ram');
      return;
    }
  }
}

function enterPhase(state, e, phase) {
  e.bossPhase = phase;
  e.round = 0;
  state.enemyShots.length = 0;
  state.beams.length = 0;
  state.warnings.length = 0;
  emit(state, 'bossPhase', { id: e.id, phase, x: e.x, y: e.y, z: e.z });
  setMode(e, state, 'sink');
}

export const UNDERTOW = {
  hp: 204,
  radius: 6,
  score: 15000,
  living: true,
  keep: true,
  lastBlast: 3, // only the last light bursts: the serpent itself swims off
  create(e) {
    e.parts = [
      part('gillLeft', 2.7, 34), part('gillRight', 2.7, 34),
      part('heart0', 4.7, 20), part('heart1', 4.7, 20), part('heart2', 4.7, 20),
      part('throat', 3.2, 76),
    ];
    e.spine = createSpine();
    e.track = createTrack(40);
    e.bossPhase = 1;
    e.damageTaken = 1;
    // What the body shows: how far the head turns to the ship, the jaw and the frills
    // open, how it suffers and how calm it is.
    Object.assign(e, { gaze: 0, jaw: 0, frill: 0, pain: 0, calm: 0, wheel: 0, held: 0, along: 0, round: 0, acts: 0, sunk: 0, reach: null, mode: null, modeT: 0 });
    e.y = -30;
  },
  update(e, state, dt) {
    if (!e.mode) setMode(e, state, 'stalk');
    e.modeT += dt;
    if (!e.called && e.mode === 'leap' && e.modeT > 1.2) {
      // It roars with its jaws open: in the middle of its first leap.
      e.called = true;
      cry(state, e, 'call');
      emit(state, 'bossPhase', { id: e.id, phase: 1, x: e.x, y: e.y, z: e.z });
    }
    if (e.mode !== 'stalk') e.sunk = damp(e.sunk, 0, 1.5, dt);
    if (e.damageTaken === 1 && e.t > TIRED) {
      e.damageTaken = 2;
      say(state, 'quill', 'It is tiring. Every hit counts double now.', { urgent: true });
    }
    e.pain = Math.max(0, e.pain - dt * 0.8);
    const before = e.y;
    if (MODES[e.mode].update(e, state, dt)) {
      const rounds = ROUNDS[e.bossPhase];
      e.acts = 0;
      setMode(e, state, e.mode === 'stalk' ? 'leap' : rounds[e.round++ % rounds.length]);
    }
    surface(state, e, before);
    e.z = state.player.z - e.ahead;
    placeParts(e);
    touch(e, state);
  },
  onPartDown(state, e, down) {
    down.charge = 0;
    const [left, right, ...rest] = e.parts;
    e.pain = 1;
    if (e.bossPhase === 1 && left.hp <= 0 && right.hp <= 0) enterPhase(state, e, 2);
    else if (e.bossPhase === 2 && rest.slice(0, 3).every((heart) => heart.hp <= 0)) {
      enterPhase(state, e, 3);
    } else if (e.bossPhase === 1) {
      state.warnings.length = 0;
      dropAttack(e, 0.8);
      say(state, 'tobi', 'One lantern out! It felt that!', { once: 'gill' });
    }
  },
  onPlayerDown(_state, e) {
    dropAttack(e, 1.5);
  },
  /** Its lights go out, it grows calm, looks at the ship once more and swims off to where it is dark. */
  updateBeaten(e, state, dt) {
    const s = e.side;
    if (!e.leaving) {
      // From a stand it can turn round; out of a charge it goes under first.
      e.leaving = e.ahead > 30 && e.y > 5 ? 'calm' : 'under';
      dropAttack(e, 0);
      for (const p of e.parts) Object.assign(p, { open: false, charge: 0 });
    }
    e.calm = damp(e.calm, 1, 1.6, dt);
    e.jaw = damp(e.jaw, 0, 2.5, dt);
    e.frill = damp(e.frill, 0, 1.6, dt);
    e.pain = 0;
    e.gaze = damp(e.gaze, e.leaving === 'calm' ? 1 : 0, 2, dt);
    if (e.leaving === 'calm') {
      e.y -= 2.2 * dt * smoothstep(0, 1, e.modeT);
      if (e.modeT > 2) {
        const { x, y, ahead } = e;
        const body = bodyKeys(e);
        const keys = [...body, [x + 7 * s, y + 1, ahead - 5], [x + 17 * s, y - 2, ahead + 2], [x + 22 * s, 2, ahead + 18]];
        for (let i = 0; i < 10; i++) keys.push([(x + 22 * s) * (1 - i / 14) - 12 * s * smoothstep(0, 9, i), i % 2 ? 5 : -5, ahead + 42 + i * 26]);
        layTrack(e.track, keys);
        e.from = keyAt(e.track, body.length - 1);
        e.along = e.from;
        e.leaving = 'home';
      }
    } else if (e.leaving === 'under') {
      e.y -= 26 * smoothstep(0, 0.8, e.modeT) * dt;
      if (submerged(e)) {
        const keys = [[0, -40, -200], [6 * s, -40, -100], [10 * s, -34, -20], [12 * s, -20, 40], [12 * s, 6, 72]];
        for (let i = 0; i < 12; i++) keys.push([12 * s * (1 - i / 8), i % 2 ? 5 : -5, 100 + i * 28]);
        layTrack(e.track, keys);
        e.along = keyAt(e.track, 2);
        e.leaving = 'home';
      }
    } else {
      e.along += 62 * dt;
      threadBody(e, e.track, e.along);
      if (e.ahead > 430) e.done = true;
    }
    e.z = state.player.z - e.ahead;
  },
};
