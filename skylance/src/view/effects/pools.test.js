import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createParticles, PARTICLE_BUDGET } from './particles.js';
import { createClock } from './timing.js';

const style = { kind: 0, life: 1, size: [1, 2], hot: [1, 1, 1, 1], cold: [0, 0, 0, 0] };

function setup() {
  const scene = new THREE.Scene();
  const particles = createParticles(scene);
  const buffer = scene.children[0].geometry.getAttribute('aOrigin').data;
  const uploaded = () => buffer.updateRanges.map(({ start, count }) => [start / buffer.stride, count / buffer.stride]);
  const originX = (index) => buffer.array[index * buffer.stride];
  return { particles, buffer, uploaded, originX };
}

describe('particle pool', () => {
  it('uploads only what was spawned', () => {
    const { particles, uploaded, originX } = setup();
    particles.spawn(style, 5, 0, 0);
    particles.spawn(style, 6, 0, 0);
    particles.update(0.1);
    expect(uploaded()).toEqual([[0, 2]]);
    expect([originX(0), originX(1)]).toEqual([5, 6]);
  });

  it('wraps around the end of the pool in two ranges', () => {
    const { particles, buffer, uploaded, originX } = setup();
    for (let i = 0; i < PARTICLE_BUDGET - 1; i++) particles.spawn(style, 1, 0, 0);
    particles.update(0.1);
    buffer.clearUpdateRanges();
    for (const x of [7, 8, 9]) particles.spawn(style, x, 0, 0);
    particles.update(0.1);
    expect(uploaded()).toEqual([[PARTICLE_BUDGET - 1, 1], [0, 2]]);
    expect([originX(PARTICLE_BUDGET - 1), originX(0), originX(1)]).toEqual([7, 8, 9]);
  });

  it('uploads everything once when flooded or cleared', () => {
    const { particles, buffer, uploaded, originX } = setup();
    for (let i = 0; i < PARTICLE_BUDGET + 10; i++) particles.spawn(style, 1, 0, 0);
    particles.update(0.1);
    expect(uploaded()).toEqual([[0, PARTICLE_BUDGET]]);
    buffer.clearUpdateRanges();
    particles.clear();
    particles.update(0.1);
    expect(uploaded()).toEqual([[0, PARTICLE_BUDGET]]);
    expect(originX(0)).toBe(0);
  });
});

describe('effect clock', () => {
  it('follows the running time and stands still while paused', () => {
    const clock = createClock();
    expect(clock(0.016, 10)).toBe(0.016);
    expect(clock(0.016, 10.5)).toBeCloseTo(0.5);
    expect(clock(0, 10.5)).toBe(0);
  });

  it('never jumps by more than a second or backwards', () => {
    const clock = createClock();
    clock(0.016, 0);
    expect(clock(0.016, 60)).toBe(1);
    expect(clock(0.016, 3)).toBe(0);
  });
});
