import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../sim/enemies.js';
import { isCreature } from './index.js';
import { parseCreature } from './load.js';
import { createBody } from './school.js';

const folder = new URL('../../../assets/reef/', import.meta.url);
const files = readdirSync(folder).filter((name) => name.endsWith('.bin'));
const read = (name) => {
  const bytes = readFileSync(new URL(name, folder));
  return parseCreature(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};

describe.each(files)('creature %s', (name) => {
  const { geometry, bones } = read(name);
  const { position, joints, weights, normal } = geometry.attributes;

  it('has whole triangles over finite points', () => {
    const { array } = geometry.index;
    expect(array.length % 3).toBe(0);
    expect(array.every((i) => i < position.count)).toBe(true);
    expect(position.array.every(Number.isFinite)).toBe(true);
  });

  it('hangs every vertex on bones that exist, with weights that add up', () => {
    for (let i = 0; i < joints.count; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        expect(joints.array[i * 4 + k]).toBeLessThan(bones.length);
        sum += weights.array[i * 4 + k];
      }
      expect(sum).toBe(255);
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeGreaterThan(0.9);
    }
  });

  it('rests in the shape it was sculpted in', () => {
    const body = createBody({ geometry, bones });
    body.object.updateMatrixWorld(true);
    for (const { bone, at } of body.list) {
      const e = bone.matrixWorld.elements;
      expect(Math.hypot(e[12] - at[0], e[13] - at[1], e[14] - at[2])).toBeLessThan(1e-6);
    }
  });
});

describe('the reef', () => {
  it.each(Object.keys(ENEMIES).filter((type) => ENEMIES[type].organic))('%s is drawn as a creature', (type) => {
    expect(isCreature(type)).toBe(true);
  });
});
