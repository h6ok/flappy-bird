import { Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOUNDS } from '../../config.js';
import { COAST } from './coast.js';
import { createScenery } from './scenery.js';

describe('scenery', () => {
  const scenery = createScenery(new MeshBasicMaterial());
  for (const step of scenery.steps) step();
  const snapshot = () => scenery.object.children.map(({ count, instanceMatrix }) => Array.from(instanceMatrix.array.slice(0, count * 16)));

  for (const [screen, narrow] of [['wide', 0], ['narrow', 1]]) {
    it(`stays out of the flight corridor along the whole stage on a ${screen} screen`, () => {
      const matrix = new Matrix4();
      const point = new Vector3();
      let closest = Infinity;
      scenery.setNarrow(narrow);
      for (let distance = 0; distance < COAST.gates.from + 600; distance += 400) {
        scenery.update(distance, { underway: distance / 42 });
        for (const mesh of scenery.object.children) {
          const { position } = mesh.geometry.attributes;
          for (let i = 0; i < mesh.count; i += 1) {
            mesh.getMatrixAt(i, matrix);
            for (let v = 0; v < position.count; v += 5) {
              point.fromBufferAttribute(position, v).applyMatrix4(matrix);
              // High above the ship's ceiling things may lean in.
              if (point.y < BOUNDS.yMax * 2) closest = Math.min(closest, Math.abs(point.x));
            }
          }
        }
      }
      expect(closest).toBeGreaterThan(BOUNDS.x + 5);
    }, 60000);
  }

  it('looks the same whenever a place is visited', () => {
    scenery.update(1000);
    const first = snapshot();
    scenery.update(2000);
    expect(snapshot()).not.toEqual(first);
    scenery.update(1000);
    expect(snapshot()).toEqual(first);
  });
});
