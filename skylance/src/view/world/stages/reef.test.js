import { readFileSync } from 'node:fs';
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOUNDS } from '../../../config.js';
import { openPack } from '../pack.js';
import { CORRIDOR, createProcession } from '../procession.js';
import { createGround } from './reef/floor.js';
import { layOutReef } from './reef/plan.js';

const LENGTH = 4900;
const file = readFileSync(new URL('../../../../assets/reef/world/scenery.bin', import.meta.url));
const pack = openPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const plan = layOutReef(LENGTH);
const ground = createGround(plan.depthAt);
const lanes = [{ spacing: 58, wide: [36, 60], narrow: [25, 34] }, { spacing: 88, wide: [96, 134], narrow: [70, 90] }, { spacing: 128, wide: [185, 255], narrow: [125, 170] }];

describe('reef', () => {
  it('has a light version of every model it plans with', () => {
    const { names } = createProcession({ models: {}, plan, lanes, ground });
    for (const name of names) {
      expect(pack.names).toContain(name);
      expect(pack.info(`${name}Far`).indices).toBeLessThan(pack.info(name).indices * 0.4);
    }
    expect(file.length).toBeLessThan(12e6);
  });

  it('keeps the floor under water, and lets it fall away before the boss', () => {
    for (let along = -300; along < LENGTH * 1.3; along += 37) for (let x = -80; x <= 80; x += 16) expect(ground(x, along)).toBeLessThan(-1);
    expect(plan.depthAt(LENGTH)).toBeGreaterThan(40);
    expect(ground(0, LENGTH)).toBeLessThan(-40);
  });

  it.each([['wide', 0], ['narrow', 1]])('leaves the corridor free on a %s screen', (_, narrow) => {
    const procession = createProcession({
      models: { near: pack.build, far: (name) => pack.build(`${name}Far`) }, material: new MeshBasicMaterial({ side: DoubleSide }), plan, lanes, ground,
    });
    for (const build of procession.steps) build();
    procession.setNarrow(narrow);
    const ray = new Raycaster();
    const hits = [];
    for (let distance = 0; distance < LENGTH + 700; distance += 200) {
      procession.update(distance);
      const shown = procession.object.children.filter(({ visible }) => visible);
      for (const mesh of shown) mesh.boundingSphere = null; // copies have moved
      // Along the edges of the flight area and beyond, and just above the water.
      for (const x of [-CORRIDOR + 2, -BOUNDS.x, 0, BOUNDS.x, CORRIDOR - 2]) {
        for (const y of [0.2, BOUNDS.yMax * 0.5, BOUNDS.yMax + 8]) {
          ray.set(new Vector3(x, y, -distance), new Vector3(0, 0, -1));
          ray.far = 200;
          if (ray.intersectObjects(shown, false).length) hits.push([distance, x, y].join());
        }
      }
    }
    expect(hits).toEqual([]);
  }, 60000);
});
