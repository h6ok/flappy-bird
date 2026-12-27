import { describe, expect, it } from 'vitest';
import { createFlashes, GAP } from './flashes.js';
import { createLightning } from './lightning.js';
import { LOOK } from './styles.js';

/** Lets strikes fall every `every` seconds; counts light at the foot and how bright each path starts. */
function storm(every, seconds) {
  const flashes = createFlashes();
  flashes.clear();
  let lights = 0;
  let frame = [];
  const particles = { spawn: (look) => { if (look === LOOK.glow) lights++; } };
  const beams = { glow() {}, add: (...a) => frame.push(a.at(-1)) };
  const lightning = createLightning(particles, beams, flashes, { sparks() {} });
  const surface = { wave: {}, mist: {} };
  const starts = [];
  for (let t = 0, next = 0, id = 0; t < seconds; t += 1 / 60) {
    const strikes = t >= next;
    if (strikes) {
      lightning.strike({ id: id++, x: 0, y: 0, z: 0 }, surface);
      next += every;
    }
    frame = [];
    flashes.update(1 / 60);
    lightning.update(1 / 60);
    if (strikes) starts.push(Math.max(...frame));
  }
  lightning.clear();
  flashes.clear();
  return { lights, starts };
}

describe('lightning', () => {
  it('gives strikes in quick succession no light of their own', () => {
    const { lights, starts } = storm(0.1, 3);
    expect(lights).toBeLessThanOrEqual(Math.ceil(3 / GAP));
    expect(starts[0]).toBeGreaterThan(0.9);
    expect(starts.length).toBe(30);
  });

  it('keeps every strike bright when they are far enough apart', () => {
    const { lights, starts } = storm(1, 4);
    expect(lights).toBe(4);
    for (const s of starts) expect(s).toBeGreaterThan(0.9);
  });

  it('draws a strike that comes too soon as a dim thread', () => {
    const { starts } = storm(0.41, 0.8); // the second falls 0.41 s after the first, which has nearly died away by then
    expect(starts).toHaveLength(2);
    expect(starts[1]).toBeLessThan(0.45);
  });
});
