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

  it('keeps clear of panels, also while it rises', () => {
    const status = { left: 10, right: 280, top: 500, bottom: 590 };
    const radio = { left: 0, right: 400, top: 60, bottom: 150 };
    const boxes = [box(100, 540), box(90, 545), box(200, 120), box(210, 170), box(500, 540)];
    stackPops(boxes, [status, radio], { left: 0, right: 600, bottom: 592 });
    for (const b of boxes.slice(0, 4)) for (const panel of [status, radio]) {
      expect(upper(b) - b.height * 1.9 >= panel.bottom || upper(b) + b.height <= panel.top).toBe(true);
    }
    expect(boxes[4].lift).toBe(0); // beside them nothing is in the way
    boxes.forEach((a, i) => boxes.slice(0, i).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it('goes aside when a whole column is taken', () => {
    const column = { left: 100, right: 300, top: 0, bottom: 600 };
    const boxes = [box(200, 300), box(210, 300)];
    stackPops(boxes, [column], { left: 0, right: 900, bottom: 600 });
    for (const b of boxes) expect(b.x + b.aside - b.width / 2).toBeGreaterThanOrEqual(300);
    expect(overlap(...boxes.map((b) => ({ ...b, x: b.x + b.aside })))).toBe(false);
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
