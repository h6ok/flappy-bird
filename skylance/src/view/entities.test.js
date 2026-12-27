import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createEntityPool } from './entities.js';

describe('views of entities', () => {
  it('are made anew when a new game gives the same id to something else', () => {
    const scene = new THREE.Scene();
    const removed = [];
    const pool = createEntityPool(scene, {
      create: ({ type, hw }) => Object.assign(new THREE.Object3D(), { name: `${type} ${hw}` }),
      remove: (view) => removed.push(view.name),
    });
    const names = () => scene.children.map(({ name }) => name);
    const tower = { id: 7, type: 'pillar', hw: 3, x: 0, y: 0, z: -50 };
    pool.sync([tower]);
    const first = pool.get(7);
    tower.z = -40;
    pool.sync([tower]);
    expect(pool.get(7)).toBe(first);
    pool.sync([{ ...tower, type: 'beam' }]);
    expect(names()).toEqual(['beam 3']);
    pool.sync([{ ...tower, type: 'beam', hw: 9 }]);
    expect(names()).toEqual(['beam 9']);
    pool.sync([]);
    expect(names()).toEqual([]);
    expect(removed).toEqual(['pillar 3', 'beam 3', 'beam 9']);
  });
});
