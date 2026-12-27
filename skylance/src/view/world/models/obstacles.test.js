import { describe, expect, it } from 'vitest';
import { OBSTACLES } from './obstacles.js';

/** Extents of the vertices with |x| below `within`. */
function extents({ geometry }, within) {
  const { position } = geometry.attributes;
  const out = { x: 0, z: 0, low: Infinity, high: -Infinity };
  for (let i = 0; i < position.count; i += 1) {
    if (Math.abs(position.getX(i)) > within) continue;
    out.x = Math.max(out.x, Math.abs(position.getX(i)));
    out.z = Math.max(out.z, Math.abs(position.getZ(i)));
    out.low = Math.min(out.low, position.getY(i));
    out.high = Math.max(out.high, position.getY(i));
  }
  return out;
}

// What you see has to be what you hit.
describe('obstacle models fill their collision box', () => {
  for (const [hw, hh] of [[3, 11], [2, 6]]) {
    OBSTACLES.pillar.forEach((design, i) => {
      it(`pillar ${i} at ${hw} x ${hh}`, () => {
        const size = extents(design({ hw, hh, hd: hw, x: 0, y: hh, z: 0 }, {}), Infinity);
        expect(size.x).toBeCloseTo(hw, 0);
        expect(size.z).toBeCloseTo(hw, 0);
        expect(size.high).toBeCloseTo(hh, 0);
        expect(size.low).toBeLessThan(-hh);
      });
    });
  }
  OBSTACLES.beam.forEach((design, i) => {
    it(`beam ${i} across the corridor`, () => {
      const size = extents(design({ hw: 24, hh: 1.4, hd: 1.4, x: 0, y: 9, z: 0 }, {}), 20);
      expect(size.z).toBeCloseTo(1.4, 1);
      expect(size.high).toBeCloseTo(1.4, 1);
      expect(size.low).toBeCloseTo(-1.4, 1);
    });
  });
});
