import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTelegraphs } from './telegraphs.js';

describe('warnings', () => {
  it.each(['dash', 'beam', 'lane'])('a %s blinks at a steady rate below three a second, however late in the game', (kind) => {
    const scene = new THREE.Scene();
    const telegraphs = createTelegraphs(scene);
    const [bars] = scene.children;
    const count = (start) => {
      const duration = 4;
      const counts = [];
      for (let i = 0; i < duration * 60; i++) {
        const t = duration - i / 60;
        telegraphs.update({ warnings: [{ kind, x: 0, y: 8, z: -30, hw: 4, hh: 4, t, duration }], beams: [] }, start + i / 60);
        counts.push(bars.count);
      }
      const off = Math.min(...counts);
      expect(Math.max(...counts)).toBeGreaterThan(off);
      return counts.filter((n, i) => i && n === off && counts[i - 1] > off).length / duration;
    };
    for (const start of [0, 300, 3000]) {
      expect(count(start)).toBeGreaterThan(1.5);
      expect(count(start)).toBeLessThanOrEqual(2.5);
    }
  });
});
