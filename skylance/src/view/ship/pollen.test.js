import { expect, it } from 'vitest';
import { createPollen } from './pollen.js';

const calm = { x: 0, y: 8, z: 0, rollT: 0 };
const run = (pollen, seconds, player = calm) => { for (let t = 0; t < seconds; t += 1 / 60) pollen.update(1 / 60, player); };
const at = (stage) => {
  const pollen = createPollen();
  pollen.onEvent({ type: 'start', stage }, calm);
  return pollen;
};
const cloud = { type: 'spores', x: 2, y: 9, z: -8, radius: 5 };

it('other stages leave the craft clean, whatever bursts', () => {
  for (const stage of ['coast', 'reef', undefined]) {
    const pollen = at(stage);
    pollen.onEvent(cloud, calm);
    pollen.onEvent({ type: 'breach', x: 0, z: -8, radius: 6 }, calm);
    run(pollen, 5);
    expect(pollen.now).toEqual({ dusted: 0, shaken: 0 });
  }
});

it('a cloud close by dusts it more, which wears off to the light dusting of the air', () => {
  const pollen = at('valley');
  const light = pollen.now.dusted;
  expect(light).toBeGreaterThan(0.2);
  pollen.onEvent({ ...cloud, x: 40 }, calm);
  expect(pollen.now.dusted).toBe(light);
  pollen.onEvent(cloud, calm);
  expect(pollen.now.dusted).toBeGreaterThan(0.8);
  run(pollen, 60);
  expect(pollen.now.dusted).toBeCloseTo(light, 2);
});

it('a roll shakes it off', () => {
  const pollen = at('valley');
  pollen.update(1 / 60, { ...calm, rollT: 0.4 });
  expect(pollen.now.shaken).toBeGreaterThan(0.1);
  run(pollen, 0.5, { ...calm, rollT: 0.4 });
  expect(pollen.now.dusted).toBeLessThan(0.1);
  run(pollen, 0.1);
  expect(pollen.now.shaken).toBe(0);
});
