import { describe, expect, it } from 'vitest';
import { stackPops } from './pops.js';

const box = (x, y, extra) => ({ x, y, width: 120, height: 24, top: -12, lift: 0, ...extra });
const upper = (b) => b.y + b.top - b.lift;
const overlap = (a, b) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && upper(a) < upper(b) + b.height && upper(b) < upper(a) + a.height;

describe('popups', () => {
  it('leaves popups that are apart where they are', () => {
    const boxes = [box(100, 200), box(300, 200), box(100, 260)];
    stackPops(boxes);
    expect(boxes.map((b) => b.lift)).toEqual([0, 0, 0]);
  });

  it('stacks any pile so that nothing overlaps, and the oldest stays', () => {
    const boxes = Array.from({ length: 8 }, (_, i) => box(200 + (i % 3) * 25, 200 + (i % 4) * 9, { height: 20 + (i % 2) * 14 }));
    stackPops(boxes);
    expect(boxes[0].lift).toBe(0);
    boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it('goes down when there is no room above', () => {
    const boxes = Array.from({ length: 6 }, () => box(200, 60));
    stackPops(boxes);
    stackPops(boxes);
    boxes.forEach((a, i) => {
      expect(upper(a)).toBeGreaterThanOrEqual(6);
      boxes.slice(0, i).forEach((b) => expect(overlap(a, b)).toBe(false));
    });
  });

  it('keeps the lift when the neighbour is gone', () => {
    const boxes = [box(200, 200), box(200, 200)];
    stackPops(boxes);
    const { lift } = boxes[1];
    expect(lift).toBeGreaterThan(20);
    stackPops([boxes[1]]);
    expect(boxes[1].lift).toBe(lift);
  });
});
