import { describe, expect, it } from 'vitest';
import { ENEMIES, createEnemy } from '../../../sim/enemies.js';
import { MODELS } from './index.js';

describe('enemy models', () => {
  it('there is one for every enemy type', () => {
    expect(Object.keys(MODELS).sort()).toEqual(Object.keys(ENEMIES).sort());
  });

  it.each(Object.keys(MODELS))('%s shares geometry between copies and stays light', (type) => {
    const [a, b] = [MODELS[type](), MODELS[type]()];
    const geometries = (model) => {
      const list = [];
      model.object.traverse((node) => node.isMesh && list.push(node.geometry));
      return list;
    };
    expect(geometries(a)).toEqual(geometries(b));
    const triangles = geometries(a).reduce((sum, g) => sum + (g.index?.count ?? g.attributes.position.count) / 3, 0);
    expect(triangles).toBeLessThan(type === 'warden' ? 9000 : 4500);
    expect(geometries(a).length).toBeLessThanOrEqual(type === 'warden' ? 34 : 16);
  });

  it.each(['harrow', 'warden'])('%s has a weak point for every part in the rules', (type) => {
    const enemy = createEnemy(1, { type, x: 0, y: 0 }, 0);
    expect(Object.keys(MODELS[type]().weak).sort()).toEqual(enemy.parts.map((part) => part.name).sort());
  });
});
