/**
 * Undertow, the serpent under the reef. So far this is how it moves: it leaps
 * across the course, rears up in front of the ship, dives beneath it, and winds
 * itself around the course. The fight builds on that.
 */
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { cry, emit } from '../core.js';
import { bodyKeys, coast, createSpine, createTrack, keyAt, layTrack, threadBody } from './serpent.js';

const part = (name, x, y, z, radius, hp) => ({ name, x, y, z, radius, hp, maxHp: hp, open: false, hitFlash: 0, charge: 0 });
/** Points of the spine that carry the heart lights. */
export const HEARTS = [10, 15, 20];

const LEAP_SPEED = 46;
const REAR = { ahead: 47, y: 14.5, rise: 2.6 };
const DIVE_SPEED = 44;
/** The coils: an oval tube around the course, wide enough to fly through. */
const COIL = { x: 21, y: 18, middle: 9.5, near: 38, pitch: 25, turns: 2.15, speed: 74 };
const SWEEP_SPEED = 48;

function setMode(e, mode) {
  e.mode = mode;
  e.modeT = 0;
  e.from = e.along ?? 0;
}

/** Tell the camera and the water when the head breaks the surface. */
function surface(state, e, before) {
  if (before < 0 === e.y < 0 || e.modeT < 0.05) return; // a new mode may start somewhere else
  // Winding round the course it goes in and out several times: that is one moment, not many.
  if (e.mode === 'coil' && e.modeT > 2 || e.mode === 'sweep') return;
  emit(state, e.y >= 0 ? 'breach' : 'dive', { id: e.id, x: e.x, z: state.player.z - e.ahead, radius: 6 });
}

/** Nothing of it shows any more, so it may come up anywhere. */
const submerged = (e) => e.spine.every((p) => e.y + p.y < -p.radius - 2);

const MODES = {
  /** Out of the sea on one side, over the course and into the sea on the other. */
  leap: {
    enter(e) {
      const s = e.side;
      layTrack(e.track, [
        [-128 * s, -34, 150], [-92 * s, -34, 128], [-58 * s, -22, 104], [-37 * s, 3, 88], [-19 * s, 23, 76], [0, 30, 68],
        [18 * s, 22, 62], [33 * s, 2, 58], [45 * s, -20, 56], [66 * s, -40, 62], [120 * s, -46, 90], [190 * s, -46, 140], [300 * s, -46, 200],
      ]);
      e.along = 82;
      e.from = e.along;
    },
    update(e) {
      e.along = e.from + LEAP_SPEED * e.modeT;
      threadBody(e, e.track, e.along);
      e.gaze = 0.4 * smoothstep(-5, 20, e.y);
      e.jaw = smoothstep(4, 22, e.y);
      e.frill = e.jaw;
      return e.modeT > 3 && submerged(e) ? 'rear' : null;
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
      const x = e.stand + Math.sin(t * 0.8) * 4;
      const y = lerp(-26, REAR.y + 3.5 * Math.sin(up * Math.PI), up) + Math.sin(t * 1.25) * 1.3 * up;
      const ahead = REAR.ahead + Math.sin(t * 0.55) * 3;
      const sink = (1 - up) * 24;
      const keys = [[x, y, ahead], [x * 0.92, y + 1.6, ahead + 8], [x * 0.7, y - 1.2, ahead + 16], [x * 0.35, y - 11, ahead + 20.5], [0, y - 24, ahead + 24]];
      // The rest of it loops through the water, waves running towards the tail.
      for (let j = 0; j < 13; j++) {
        const wide = 12 + 34 * smoothstep(0, 5, j);
        keys.push([Math.sin(j * 0.62 + 0.5) * wide * e.side, -7 + 15 * smoothstep(0, 2, j) * Math.sin(j * 1.5 - t * 0.9) - sink, ahead + 30 + j * 5.5]);
      }
      keys.reverse();
      layTrack(e.track, keys);
      e.along = e.track.length;
      threadBody(e, e.track, e.along);
      e.gaze = smoothstep(0.5, 0.9, up);
      // It roars once it stands.
      e.jaw = smoothstep(2.2, 2.7, t) * smoothstep(4.4, 3.8, t) + 0.08 + 0.05 * Math.sin(t * 1.6);
      e.frill = Math.max(smoothstep(2, 2.6, t) * smoothstep(5.2, 4.4, t), 0.25);
      return t > 7.5 ? 'dive' : null;
    },
  },
  /** Head first over the ship's course and under it, the whole body after it. */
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
    update(e, state) {
      e.along = e.from + DIVE_SPEED * (e.modeT - 0.6 * (1 - Math.exp(-e.modeT / 0.6)));
      threadBody(e, e.track, e.along);
      e.gaze = smoothstep(0.9, 0.1, e.modeT);
      e.jaw = 0.3 * smoothstep(1.2, 0.4, e.modeT);
      e.frill = smoothstep(1, 0.2, e.modeT) * 0.4;
      return e.modeT > 2 && submerged(e) ? 'coil' : null;
    },
  },
  /** Winds itself around the course from far ahead; its head comes last and looks in. */
  coil: {
    enter(e, state) {
      const { turns, pitch, near, middle } = COIL;
      const keys = [];
      const s = e.side;
      const last = Math.PI * 0.22; // ends up at the side, above the middle
      const steps = Math.round(turns * 12);
      for (let i = -3; i < 0; i++) keys.push([Math.cos(last - turns * Math.PI * 2) * COIL.x * s, -34 + i * 14 + 24, near + pitch * turns - i * 26]);
      for (let i = 0; i <= steps; i++) {
        const left = 1 - i / steps;
        const a = last - left * turns * Math.PI * 2;
        keys.push([Math.cos(a) * COIL.x * s, middle + Math.sin(a) * COIL.y, near + pitch * turns * left]);
      }
      layTrack(e.track, keys);
      emit(state, 'coil', { id: e.id, radius: 6, seconds: 9 });
    },
    update(e) {
      const { length } = e.track;
      const { modeT: t } = e;
      e.along = coast(t, COIL.speed, length);
      const held = smoothstep(length - 30, length, e.along);
      // Once it has closed the ring, the whole of it wheels to and fro.
      e.wheel = held * (0.5 - 0.5 * Math.cos(Math.max(0, t - length / COIL.speed - 1.2) * 0.75)) * 1.1 * e.side;
      threadBody(e, e.track, e.along, (p) => wheel(p, e.wheel, 0));
      e.gaze = held;
      e.jaw = 0.1 + 0.3 * held;
      e.frill = held * 0.7;
      return t > length / COIL.speed + 6.6 ? 'sweep' : null;
    },
  },
  /** The coils rush over the ship, which slips out through the last of them. */
  sweep: {
    enter(e) {
      e.hold = e.wheel;
    },
    update(e) {
      const back = 6 * smoothstep(0, 0.9, e.modeT);
      const shift = back - SWEEP_SPEED * Math.max(0, e.modeT - 0.7);
      threadBody(e, e.track, e.along, (p) => wheel(p, e.hold + e.modeT * 0.5 * e.side, shift));
      e.gaze = smoothstep(1, 0.4, e.modeT);
      e.jaw = 1 - e.gaze;
      e.frill = 1;
      return shift < -COIL.near - COIL.pitch * COIL.turns - 60 ? 'leap' : null;
    },
  },
};

/** Turn a point about the middle of the coils and move it along the course. */
function wheel(p, angle, shift) {
  const x = p.x / COIL.x;
  const y = (p.y - COIL.middle) / COIL.y;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  p.x = (x * c - y * s) * COIL.x;
  p.y = COIL.middle + (x * s + y * c) * COIL.y;
  p.ahead += shift;
}

/** Organs sit on the body, wherever that is just now. */
function placeParts(e) {
  const [left, right, ...rest] = e.parts;
  // As the head looks at the ship its gills are to the left and right of it.
  Object.assign(left, { x: -3.6, y: -1.1, z: -3 });
  Object.assign(right, { x: 3.6, y: -1.1, z: -3 });
  HEARTS.forEach((at, i) => Object.assign(rest[i], { x: e.spine[at].x, y: e.spine[at].y, z: e.spine[at].z }));
  Object.assign(rest[3], { x: 0, y: -1.2, z: 1 });
}

export const UNDERTOW = {
  hp: 280,
  radius: 6,
  score: 15000,
  living: true,
  keep: true,
  create(e) {
    e.parts = [
      part('gillLeft', 0, 0, 0, 2.6, 40), part('gillRight', 0, 0, 0, 2.6, 40),
      part('heart0', 0, 0, 0, 4.6, 34), part('heart1', 0, 0, 0, 4.6, 34), part('heart2', 0, 0, 0, 4.6, 34),
      part('throat', 0, 0, 0, 3, 98),
    ];
    e.spine = createSpine();
    e.track = createTrack(40);
    e.bossPhase = 1;
    /** What the body shows: how far the head turns to the ship, the jaw and the frills open. */
    Object.assign(e, { gaze: 0, jaw: 0, frill: 0, wheel: 0, along: 0, mode: null, modeT: 0 });
    e.y = -30;
  },
  update(e, state, dt) {
    if (!e.mode) {
      setMode(e, 'leap');
      MODES.leap.enter(e, state);
    }
    // It roars with its jaws open: in the middle of its first leap.
    if (!e.called && e.mode === 'leap' && e.modeT > 1.2) {
      e.called = true;
      cry(state, e, 'call');
    }
    e.modeT += dt;
    const before = e.y;
    const next = MODES[e.mode].update(e, state, dt);
    surface(state, e, before);
    if (next) {
      if (next === 'leap') e.side = -e.side;
      setMode(e, next);
      MODES[next].enter(e, state);
    }
    placeParts(e);
    e.z = state.player.z - e.ahead;
  },
};
