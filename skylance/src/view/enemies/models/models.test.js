import { describe, expect, it } from 'vitest';
import { ENEMIES, createEnemy } from '../../../sim/enemies.js';
import { ANIMATIONS } from '../animate.js';
import { JETS, MODELS, MUZZLES } from './index.js';
import { isCreature } from '../../creatures/index.js';

/** Triangles of the big machines; everything else flies in groups. */
const LIMIT = { warden: 20000, harrow: 11000 };

const jointNames = (type) => MODELS[type]().joints.map(({ name }) => name);

describe('enemy models', () => {
  it.each(Object.keys(ENEMIES).filter((type) => !isCreature(type)))('there is a model and a motion for the %s', (type) => {
    expect(MODELS[type]).toBeTypeOf('function');
    expect(ANIMATIONS[type]).toBeTypeOf('function');
  });

  it.each(Object.keys(MODELS))('%s is built once, sound and light', (type) => {
    const model = MODELS[type]();
    expect(MODELS[type]()).toBe(model);
    const { position, normal, joint } = model.geometry.attributes;
    expect(position.count / 3).toBeLessThan(LIMIT[type] ?? 5500);
    for (const { array } of [position, normal]) expect(array.every(Number.isFinite)).toBe(true);
    expect(joint.array.every((j) => j >= 0 && j < model.joints.length)).toBe(true);
  });

  it('lights are attached to joints that exist', () => {
    for (const [type, parts] of Object.entries(MUZZLES)) {
      for (const [joint] of Object.values(parts).flat()) expect(jointNames(type)).toContain(joint);
    }
    for (const [type, jets] of Object.entries(JETS)) {
      for (const [joint] of jets) expect(jointNames(type)).toContain(joint);
    }
  });

  it.each(['harrow', 'warden'])('%s has a joint and a muzzle for every part in the rules', (type) => {
    for (const { name } of createEnemy(1, { type, x: 0, y: 0 }, 0).parts) {
      expect(jointNames(type)).toContain(name);
      expect(MUZZLES[type][name]).toBeDefined();
    }
  });
});
