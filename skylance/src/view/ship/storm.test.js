import { expect, it } from 'vitest';
import { createStorm } from './storm.js';

const craft = { x: 0, y: 8, z: 0 };
const at = (stage) => {
  const storm = createStorm();
  storm.onEvent({ type: 'start', stage }, craft);
  return storm;
};
const run = (storm, seconds, player = craft) => { for (let t = 0; t < seconds; t += 1 / 60) storm.update(1 / 60, player); };
const strike = { type: 'strike', x: 4, z: -20 };

it('other stages know neither rain nor static', () => {
  for (const stage of ['coast', 'reef', 'valley']) {
    const storm = at(stage);
    storm.onEvent({ type: 'leader', x: 0, z: -20, seconds: 1 }, craft);
    storm.onEvent(strike, craft);
    storm.onEvent({ type: 'weather', rain: 1 }, craft);
    run(storm, 1);
    expect(storm.now).toEqual({ rain: 0, wet: 0, humid: 0, static: 0 });
  }
});

it('a leader close by charges the hull, a strike makes it crackle, and it dies away', () => {
  const storm = at('canopy');
  storm.onEvent({ type: 'leader', x: 40, z: -20, seconds: 1 }, craft);
  run(storm, 0.5);
  expect(storm.now.static).toBe(0);
  storm.onEvent({ type: 'leader', x: 4, z: -20, seconds: 1 }, craft);
  run(storm, 0.5);
  expect(storm.now.static).toBeGreaterThan(0.2);
  storm.onEvent(strike, craft);
  expect(storm.now.static).toBeGreaterThan(0.8);
  run(storm, 2);
  expect(storm.now.static).toBe(0);
});

it('the craft dries above the clouds and stays in humid air', () => {
  const storm = at('canopy');
  expect(storm.now.wet).toBeGreaterThan(0.5);
  storm.onEvent({ type: 'weather', ceiling: 6 }, craft);
  run(storm, 12);
  expect(storm.now.rain).toBeLessThan(0.02);
  expect(storm.now.wet).toBeLessThan(0.05);
  expect(storm.now.humid).toBe(1);
  run(storm, 4, { ...craft, y: 3 });
  expect(storm.now.rain).toBeGreaterThan(0.5);
});
