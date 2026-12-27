import { afterEach, expect, it, vi } from 'vitest';

const calm = { value: false };
vi.mock('../../ui/settings.js', () => ({ settings: { get reducedMotion() { return calm.value; } } }));
const { createFlashes, skyLight } = await import('./flashes.js');

afterEach(() => { calm.value = false; });

/** The light of every frame while something asks for a flash at each `ask` seconds. */
function record(ask, seconds = 6) {
  const flashes = createFlashes();
  flashes.clear();
  const frames = [];
  let next = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (t >= next) {
      flashes.flash(1, 0, 0, 0);
      next += ask;
    }
    flashes.update(1 / 60);
    frames.push(skyLight.value);
  }
  return frames;
}
/** Frames in which the light begins to rise. */
const starts = (frames) => frames.flatMap((v, i) => (v > frames[i - 1] + 1e-6 && !(frames[i - 1] > frames[i - 2] + 1e-6) ? [i] : []));

it.each([0.01, 0.1, 0.2, 0.3, 0.34, 0.5])('never flashes more than three times in any second, asked every %s s', (ask) => {
  const at = starts([0, 0, ...record(ask)]);
  expect(at.length).toBeGreaterThan(5);
  for (const from of at) expect(at.filter((i) => i >= from && i <= from + 60).length).toBeLessThanOrEqual(3);
});

it('is one soft pulse, and much weaker with reduced motion', () => {
  const frames = record(99, 3);
  expect(starts([0, 0, ...frames])).toHaveLength(1);
  expect(Math.max(...frames)).toBeLessThanOrEqual(1);
  expect(frames.at(-1)).toBe(0);
  calm.value = true;
  expect(Math.max(...record(99, 3))).toBeLessThan(0.25);
});
