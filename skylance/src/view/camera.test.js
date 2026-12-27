import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MARKERS, STEP } from '../config.js';
import { createGame, drainEvents, noInput, startGame, step } from '../sim/game.js';
import { createCameraRig } from './camera.js';
import { placeMarkers } from './ship/framing.js';

const RISE = 3.5; // seconds from the boss's entrance until the camera is long back

/** Flies up to the boss and through its entrance, with one camera that is told about it and one that is not. */
function meetBoss(aspect, stick) {
  const state = createGame();
  startGame(state, { seed: 3 });
  state.stage = { ...state.stage, script: [] };
  const views = [true, false].map((told) => {
    const camera = new THREE.PerspectiveCamera(60, aspect, 0.3, 1000);
    return { told, camera, rig: createCameraRig(camera) };
  });
  const frames = [];
  const fly = (seconds, record) => {
    for (let t = 0; t < seconds; t += STEP) {
      state.player.invulnerable = 9;
      step(state, { ...noInput(), ...stick(record ? t : 0) }, STEP);
      for (const event of drainEvents(state)) {
        for (const { told, rig } of views) if (told || event.type !== 'boss') rig.onEvent(event, state);
      }
      for (const { camera, rig } of views) {
        rig.update(state, STEP, state.distance);
        camera.updateMatrixWorld();
      }
      if (record) frames.push(views.map(({ camera }) => ({ marks: placeMarkers(camera, state.player, []), height: camera.position.y })));
    }
  };
  fly(2, false);
  state.distance = state.stage.length;
  fly(RISE, true);
  expect(state.bossId).not.toBeNull();
  return frames;
}

const SCREENS = [['portrait', 390 / 844], ['small portrait', 360 / 640], ['tablet', 1024 / 768], ['desktop', 1280 / 720], ['phone landscape', 844 / 390]];
const STICKS = [-1, -0.5, 0, 0.5, 1].flatMap((x) => [-1, 0, 0.5, 1].map((y) => [x, y]));

describe.each(SCREENS)('while the boss rises, %s', (_, aspect) => {
  // The end-to-end tests keep the read-outs clear of the markers in the plain chase view.
  const check = (frames) => {
    let [higher, wider] = [-Infinity, -Infinity];
    for (const [staged, plain] of frames) {
      MARKERS.forEach((_range, i) => {
        const [x, y] = [staged.marks[i * 2], staged.marks[i * 2 + 1]];
        higher = Math.max(higher, y - plain.marks[i * 2 + 1]);
        wider = Math.max(wider, Math.abs(x) - Math.max(0.15, Math.abs(plain.marks[i * 2])));
        expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(0.75);
      });
    }
    expect(higher).toBeLessThan(0.04);
    expect(wider).toBeLessThan(0.04);
  };

  it('the aim markers stay where the read-outs leave room, at every stick position', () => {
    for (const [x, y] of STICKS) check(meetBoss(aspect, () => ({ x, y })));
  });

  it('also when the stick swings about', () => {
    check(meetBoss(aspect, (t) => ({ x: Math.sin(t * 5), y: Math.cos(t * 3) })));
  });

  it('the camera still dips', () => {
    const drop = Math.max(...meetBoss(aspect, () => ({ x: 0, y: 0 })).map(([staged, plain]) => plain.height - staged.height));
    expect(drop).toBeGreaterThan(1);
  });
});

/** Flies alone over open water, or past `rocks`, and gives `see` the camera after every frame. */
function fly(aspect, seconds, controls, see, { rocks = [], events = () => [], start = {} } = {}) {
  const state = createGame();
  startGame(state, { seed: 3 });
  state.stage = { ...state.stage, script: [] };
  Object.assign(state.player, start);
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.3, 1000);
  const rig = createCameraRig(camera);
  rig.onEvent({ type: 'start' }, state);
  drainEvents(state);
  rocks.forEach((rock, id) => state.obstacles.push({ id: `rock${id}`, ...rock, z: state.player.z - rock.ahead }));
  for (let t = 0; t < seconds; t += STEP) {
    Object.assign(state.player, { invulnerable: 9, energy: 1 });
    step(state, { ...noInput(), ...controls(t) }, STEP);
    for (const event of [...drainEvents(state), ...events(t)]) rig.onEvent(event, state);
    rig.update(state, STEP, t);
    camera.updateMatrixWorld();
    see(camera, state, t);
  }
}

const NINE = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y]));
const every = (seconds, t) => t % seconds < STEP;

describe.each(SCREENS)('in the thick of it, %s', (_, aspect) => {
  /** Highest and widest place of a marker once the stick has been held for a while. */
  const reach = (controls, options) => {
    const most = { up: -Infinity, side: 0 };
    fly(aspect, 4, controls, (camera, state, t) => {
      if (t < 2) return;
      const marks = placeMarkers(camera, state.player, []);
      most.up = Math.max(most.up, marks[1], marks[3]);
      most.side = Math.max(most.side, Math.abs(marks[0]), Math.abs(marks[2]));
    }, options);
    return most;
  };

  it.each([
    ['boosting', () => ({ boost: true })],
    ['braking', () => ({ brake: true })],
    ['rolling', (t) => ({ rollRight: every(0.6, t) })],
    ['being hit and bombing', () => ({}), (t) => (every(0.4, t) ? [{ type: 'playerHit' }, { type: 'bomb' }] : [])],
  ])('the aim markers stay near their usual places while %s', (_name, act, events) => {
    for (const [x, y] of NINE) {
      const usual = reach(() => ({ x, y }));
      const now = reach((t) => ({ x, y, ...act(t) }), { events });
      if (y > 0) expect(now.up - usual.up, `stick ${x},${y}`).toBeLessThan(0.07);
      expect(now.up, `stick ${x},${y}`).toBeLessThan(0.7);
      expect(now.side, `stick ${x},${y}`).toBeLessThan(0.8);
    }
  });
});

describe.each(SCREENS)('close to rocks, %s', (_, aspect) => {
  const pillar = (ahead, x) => ({ type: 'pillar', ahead, x, y: 12, hw: 3, hh: 12, hd: 3 });
  const bar = (ahead, y) => ({ type: 'beam', ahead, x: 0, y, hw: 24, hh: 1.4, hd: 1.4 });
  const PASSAGES = [
    ['past a pillar, turning in behind it', [pillar(80, 0)], (t) => ({ x: t < 1.95 ? 0 : 0.5 }), { x: -4.4 }],
    ['through a gap', [pillar(80, -6), pillar(80, 6)], () => ({}), { x: 0 }],
    ['through a slalom', [pillar(80, -3), pillar(145, 5)], (t) => ({ x: t > 2 && t < 2.4 ? -0.8 : 0 }), { x: 2.2 }],
    ['under a bar', [bar(80, 11)], () => ({}), { y: 6 }],
    ['over a bar', [bar(80, 6)], () => ({}), { y: 9.5 }],
    ['boosting past a pillar', [pillar(150, 0)], () => ({ boost: true }), { x: 4.4 }],
  ];

  it.each(PASSAGES)('%s: the lens keeps clear, sees the craft and glides', (_name, rocks, controls, start) => {
    let last = null;
    let speed = null;
    let jolt = 0;
    let room = Infinity;
    let hidden = 0;
    const box = new THREE.Box3();
    const ray = new THREE.Ray();
    fly(aspect, 5, controls, (camera, { player, obstacles }) => {
      const at = camera.position.clone();
      for (const o of obstacles) {
        box.min.set(o.x - o.hw, o.y - o.hh, o.z - o.hd);
        box.max.set(o.x + o.hw, o.y + o.hh, o.z + o.hd);
        room = Math.min(room, box.distanceToPoint(at));
        ray.origin.copy(at);
        ray.direction.set(player.x, player.y, player.z).sub(at).normalize();
        const hit = ray.intersectBox(box, new THREE.Vector3());
        if (hit && hit.distanceTo(at) < at.distanceTo(player)) hidden += 1;
      }
      at.z -= player.z;
      const move = last && at.clone().sub(last);
      if (speed) jolt = Math.max(jolt, move.distanceTo(speed));
      [last, speed] = [at, move];
    }, { rocks, start });
    expect(room).toBeGreaterThan(0.4);
    expect(hidden).toBe(0);
    expect(jolt).toBeLessThan(0.2); // metres per frame, from one frame to the next
  });
});

it('the camera eases into boost and brake, and into the ending', () => {
  const turn = (controls, seconds = 3) => {
    let last = null;
    let most = 0;
    fly(16 / 9, seconds, controls, (camera, state, t) => {
      if (t > 2.4) state.status = 'over';
      if (last) most = Math.max(most, last.angleTo(camera.quaternion));
      last = camera.quaternion.clone();
    });
    return THREE.MathUtils.radToDeg(most);
  };
  expect(turn(() => ({ brake: true }))).toBeLessThan(1);
  expect(turn(() => ({ boost: true }))).toBeLessThan(1);
});

/** A stand-in for the serpent of the reef: it breaches ahead, winds around the course, then goes under. */
const HEAD = { id: 'serpent', type: 'none', radius: 6 };
function serpent(t) {
  if (t < 1) return { x: 9, y: -20 + t * 14, ahead: 62 };
  if (t < 3) return { x: 9 - (t - 1) * 4, y: 16 * Math.sin(((t - 1) / 2) * 2) - 2, ahead: 62 - (t - 1) * 8 };
  const turn = (t - 3) * 1.4;
  return { x: Math.sin(turn + 0.1) * 20, y: 9 + Math.cos(turn) * 9, ahead: 45 + Math.sin(turn * 0.5) * 60 };
}
const CUES = [[1, 'breach'], [3, 'coil'], [8, 'dive']];

/** A stand-in for Nimbus: huge and high ahead. A gust blows while the camera looks up at it, and another later. */
const above = () => ({ x: -6, y: 34, ahead: 80 });
const GUSTS = [[1, 'loom'], [2, 'gust'], [7.5, 'gust']];

/** Two cameras on the same flight, one of which is told about the serpent. */
function meetSerpent(aspect, stick, seconds = 13, where = serpent, cues = CUES) {
  const state = createGame();
  startGame(state, { seed: 3 });
  state.stage = { ...state.stage, script: [] };
  const views = [true, false].map((told) => {
    const camera = new THREE.PerspectiveCamera(60, aspect, 0.3, 1000);
    const rig = createCameraRig(camera);
    rig.onEvent({ type: 'start' });
    return { told, camera, rig };
  });
  drainEvents(state);
  const frames = [];
  const craft = new THREE.Vector3();
  for (let t = -2; t < seconds; t += STEP) {
    state.player.invulnerable = 9;
    state.enemies = [];
    step(state, { ...noInput(), ...stick(t) }, STEP);
    drainEvents(state);
    const { x, y, ahead } = where(Math.max(0, t));
    const enemies = [{ ...HEAD, x, y, z: state.player.z - ahead }];
    for (const { told, camera, rig } of views) {
      for (const [at, type] of cues) if (told && t < at && t + STEP >= at) rig.onEvent({ ...HEAD, type, x: type === 'gust' ? 1 : x, y: 0, z: state.player.z - ahead });
      state.enemies = enemies;
      rig.update(state, STEP, t);
      camera.updateMatrixWorld();
    }
    if (t < 0) continue;
    frames.push(views.map(({ camera }) => ({
      marks: placeMarkers(camera, state.player, []),
      craft: craft.copy(state.player).project(camera).clone(),
      place: camera.position.clone().setZ(camera.position.z - state.player.z),
      turn: camera.quaternion.clone(),
      t,
    })));
  }
  return frames;
}

describe.each(SCREENS)('while a serpent breaches, coils and dives, %s', (_, aspect) => {
  it('the aim markers stay where the read-outs leave room, and the craft in the picture', () => {
    let [higher, wider, lower] = [-Infinity, -Infinity, -Infinity];
    for (const [x, y] of STICKS) {
      for (const [staged, plain] of meetSerpent(aspect, () => ({ x, y }))) {
        MARKERS.forEach((_range, i) => {
          const [mx, my] = [staged.marks[i * 2], staged.marks[i * 2 + 1]];
          higher = Math.max(higher, my - plain.marks[i * 2 + 1]);
          lower = Math.max(lower, plain.marks[i * 2 + 1] - my);
          wider = Math.max(wider, Math.abs(mx) - Math.max(0.15, Math.abs(plain.marks[i * 2])));
          expect(Math.max(Math.abs(mx), Math.abs(my))).toBeLessThan(0.75);
        });
        expect(Math.abs(staged.craft.x)).toBeLessThan(1);
        expect(Math.abs(staged.craft.y)).toBeLessThan(1);
      }
    }
    expect(higher).toBeLessThan(0.04);
    expect(wider).toBeLessThan(0.04);
    expect(lower).toBeLessThan(0.33); // not down onto the craft either
  });

  it('it moves a good deal, but glides', () => {
    const frames = meetSerpent(aspect, () => ({ x: 0, y: 0 }));
    let [most, jolt, spin] = [0, 0, 0];
    frames.forEach(([staged, plain], i) => {
      most = Math.max(most, staged.place.distanceTo(plain.place));
      if (i < 2) return;
      const [a, b] = [frames[i - 1][0], frames[i - 2][0]];
      const quiet = CUES.every(([at, kind]) => kind === 'coil' || staged.t < at || staged.t > at + 1.2); // apart from the shaking
      if (quiet) jolt = Math.max(jolt, staged.place.clone().sub(a.place).distanceTo(a.place.clone().sub(b.place)));
      if (quiet) spin = Math.max(spin, THREE.MathUtils.radToDeg(staged.turn.angleTo(a.turn)));
    });
    expect(most).toBeGreaterThan(2.5);
    expect(jolt).toBeLessThan(0.12); // metres per frame, from one frame to the next
    expect(spin).toBeLessThan(0.8); // degrees per frame
  });
});

describe.each(SCREENS)('looking up at a giant in the gusts, %s', (_, aspect) => {
  it('the aim markers stay where the read-outs leave room, and it glides', () => {
    let [higher, wider, lower, most, jolt] = [-Infinity, -Infinity, -Infinity, 0, 0];
    for (const [x, y] of [[0, 0], [-1, 0], [1, 1], [0, -1], [-1, 1]]) {
      const frames = meetSerpent(aspect, () => ({ x, y }), 10, above, GUSTS);
      frames.forEach(([staged, plain], i) => {
        MARKERS.forEach((_range, m) => {
          const [mx, my] = [staged.marks[m * 2], staged.marks[m * 2 + 1]];
          higher = Math.max(higher, my - plain.marks[m * 2 + 1]);
          lower = Math.max(lower, plain.marks[m * 2 + 1] - my);
          wider = Math.max(wider, Math.abs(mx) - Math.max(0.15, Math.abs(plain.marks[m * 2])));
          expect(Math.max(Math.abs(mx), Math.abs(my))).toBeLessThan(0.75);
        });
        expect(Math.max(Math.abs(staged.craft.x), Math.abs(staged.craft.y))).toBeLessThan(1);
        most = Math.max(most, staged.place.distanceTo(plain.place));
        if (i < 2 || x || y) return;
        const [a, b] = [frames[i - 1][0], frames[i - 2][0]];
        jolt = Math.max(jolt, staged.place.clone().sub(a.place).distanceTo(a.place.clone().sub(b.place)));
      });
    }
    expect(higher).toBeLessThan(0.04);
    expect(wider).toBeLessThan(0.04);
    expect(lower).toBeLessThan(0.33);
    expect(most).toBeGreaterThan(2.5);
    expect(jolt).toBeLessThan(0.05);
  });
});
