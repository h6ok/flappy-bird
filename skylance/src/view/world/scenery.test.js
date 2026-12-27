import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOUNDS } from '../../config.js';
import { createScenery } from './scenery.js';

describe('scenery', () => {
  const scenery = createScenery({});
  const snapshot = () => scenery.objects.map(({ count, instanceMatrix }) => Array.from(instanceMatrix.array.slice(0, count * 16)));

  it('stays out of the flight corridor along the whole stage', () => {
    const matrix = new Matrix4();
    const point = new Vector3();
    let closest = Infinity;
    for (let distance = 0; distance < 3400; distance += 400) {
      scenery.update(distance);
      for (const mesh of scenery.objects) {
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < mesh.count; i += 1) {
          mesh.getMatrixAt(i, matrix);
          for (let v = 0; v < position.count; v += 7) {
            closest = Math.min(closest, Math.abs(point.fromBufferAttribute(position, v).applyMatrix4(matrix).x));
          }
        }
      }
    }
    expect(closest).toBeGreaterThan(BOUNDS.x + 3);
  }, 30000);

  it('looks the same whenever a place is visited', () => {
    scenery.update(1000);
    const first = snapshot();
    scenery.update(2000);
    expect(snapshot()).not.toEqual(first);
    scenery.update(1000);
    expect(snapshot()).toEqual(first);
  });
});
