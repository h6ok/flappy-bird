import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STEP } from '../config.js';
import { createGame, drainEvents, noInput, startGame, step } from '../sim/game.js';
import { createCameraRig } from './camera.js';
import { MARKERS, placeMarkers } from './ship/framing.js';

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
