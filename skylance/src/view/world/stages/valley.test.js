import { readFileSync } from 'node:fs';
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOUNDS } from '../../../config.js';
import { VALLEY } from '../../../sim/valley/stage.js';
import { openPack } from '../pack.js';
import { CORRIDOR, createProcession } from '../procession.js';
import { LANES, PALETTE } from './valley.js';
import { createGround } from './valley/ground.js';
import { SLEEPERS } from './valley/perches.js';
import { layOutValley } from './valley/plan.js';
import { createTrunks } from './valley/trunks.js';

const file = readFileSync(new URL('../../../../assets/valley/world/scenery.bin', import.meta.url));
const pack = openPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const plan = layOutValley();
const ground = createGround(plan.landAt);
/** Leaves and small caps on the ground may stand this high where the craft flies. */
const LOW = 1.3;

describe('valley', () => {
  it('has a light version of every model it plans with', () => {
    const { names } = createProcession({ models: {}, plan, lanes: LANES, ground });
    for (const name of names) {
      expect(pack.names).toContain(name);
      expect(pack.info(`${name}Far`).indices).toBeLessThan(pack.info(name).indices * 0.62);
    }
    expect(file.length).toBeLessThan(25e6);
  });

  it('gives every moment of its light a value', () => {
    const lengths = [...Object.values(PALETTE.colors), ...Object.values(PALETTE.numbers)].map((list) => list.length);
    expect(new Set(lengths)).toEqual(new Set([7]));
  });

  it('fills the boxes of the rules with its trunks', () => {
    for (const make of createTrunks(pack, null).pillar) {
      const o = { x: 8, y: 13, hw: 3, hh: 13, hd: 3 };
      const { geometry, far } = make(o);
      for (const shape of [geometry, far]) {
        shape.computeBoundingBox();
        const { min, max } = shape.boundingBox;
        expect(min.y + o.y).toBeLessThan(-1); // stands in the soil
        expect(max.y).toBeGreaterThan(o.hh * 0.9);
        // Measured where ships fly; the roots may reach further.
        const { position } = shape.attributes;
        let [left, right] = [0, 0];
        for (let i = 0; i < position.count; i += 1) {
          if (position.getY(i) + o.y < 9 || position.getY(i) + o.y > 17) continue;
          left = Math.min(left, position.getX(i));
          right = Math.max(right, position.getX(i));
        }
        for (const reach of [-left, right]) {
          expect(reach).toBeGreaterThan(o.hw * 0.75);
          expect(reach).toBeLessThan(o.hw * 1.5);
        }
      }
    }
  });

  it('is level where the craft flies, and rises beside the way', () => {
    for (let along = -300; along < VALLEY.length * 1.5; along += 31) {
      for (let x = -17; x <= 17; x += 3.4) expect(Math.abs(ground(x, along))).toBeLessThan(0.3);
      expect(ground(-300, along)).toBeGreaterThan(15);
      expect(ground(300, along)).toBeGreaterThan(15);
    }
  });

  it('knows where the moths of the script sleep', () => {
    expect(SLEEPERS).toHaveLength(22);
    expect(SLEEPERS[0]).toEqual([2700, 10.5, 4]);
  });

  it.each([['wide', 0], ['narrow', 1]])('leaves the corridor free on a %s screen', (_, narrow) => {
    const procession = createProcession({
      models: { near: pack.build, far: (name) => pack.build(`${name}Far`) }, material: new MeshBasicMaterial({ side: DoubleSide }), plan, lanes: LANES, ground, perRow: 8, rooted: true,
    });
    for (const build of procession.steps) build();
    procession.setNarrow(narrow);
    const ray = new Raycaster();
    const hits = [];
    for (let distance = 0; distance < VALLEY.length + 700; distance += 200) {
      procession.update(distance);
      const shown = procession.object.children.filter(({ visible }) => visible);
      for (const mesh of shown) mesh.boundingSphere = null; // copies have moved
      for (const x of [-CORRIDOR + 2, -BOUNDS.x, 0, BOUNDS.x, CORRIDOR - 2]) {
        for (const y of [Math.abs(x) > 17 ? 6 : LOW, BOUNDS.yMax * 0.5, BOUNDS.yMax + 5]) {
          ray.set(new Vector3(x, y, -distance), new Vector3(0, 0, -1));
          ray.far = 200;
          const [hit] = ray.intersectObjects(shown, false);
          if (hit) hits.push([distance, x, y, hit.point.x.toFixed(1), hit.point.z.toFixed(0), [...procession.names][procession.object.children.indexOf(hit.object) >> 1]].join());
        }
      }
    }
    expect(hits).toEqual([]);
  }, 120000);
});
