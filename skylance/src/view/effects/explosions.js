/**
 * Recipes that turn an event into layered particles. Bigger blasts are built
 * from several smaller ones queued in a fixed list, so a boss breaks up over
 * about two seconds instead of popping.
 */
import { LOOK } from './styles.js';
import { surfaceOf } from './surface.js';
import { prefersReducedMotion, random } from './timing.js';

const QUEUE_SIZE = 32;

/** Hull colours of the chunks an enemy breaks into, mixed with dark metal. */
const PLATING = [0x5a6070, 0x7c8496, 0xb9bfcc, 0x9a4a3c, 0xc98a45];

export function createExplosions(particles, debris, shell) {
  const { spawn } = particles;
  let surface = surfaceOf();
  const queue = Array.from({ length: QUEUE_SIZE }, () => ({ wait: -1, x: 0, y: 0, z: 0, radius: 0, drift: 0, final: false }));

  /** Random direction scaled into `v`, reused between calls. */
  const v = { x: 0, y: 0, z: 0 };
  function scatter(speed) {
    const up = random(-1, 1);
    const a = random(0, Math.PI * 2);
    const flat = Math.sqrt(1 - up * up) * speed;
    v.x = Math.cos(a) * flat;
    v.y = up * speed;
    v.z = Math.sin(a) * flat;
  }

  function sparks(look, count, speed, x, y, z, drift, size = 1, tint) {
    for (let i = 0; i < count; i++) {
      scatter(random(0.35, 1) * speed);
      spawn(look, x, y, z, v.x, v.y, v.z + drift, size * random(0.7, 1.3), random(0.6, 1.2), tint);
    }
  }

  /** @param {number} drift velocity along Z, for targets that flew with the ship */
  function blast(x, y, z, radius, drift = 0, chunks = 6) {
    const calm = prefersReducedMotion();
    spawn(LOOK.flash, x, y, z, 0, 0, drift, radius * (calm ? 2.4 : 4.6));
    spawn(LOOK.glow, x, y, z, 0, 0, drift, radius * 5, 1, undefined);
    spawn(LOOK.shock, x, y, z, 0, 0, drift, radius * 2.6);
    const smokes = Math.min(9, 3 + Math.round(radius * 1.5));
    for (let i = 0; i < smokes; i++) {
      scatter(radius * 3);
      spawn(LOOK.smoke, x + v.x * 0.12, y + v.y * 0.12, z + v.z * 0.12, v.x, v.y + 1, v.z + drift, radius * random(0.9, 1.5), random(0.7, 1.3));
    }
    const fires = Math.min(18, 7 + Math.round(radius * 3));
    for (let i = 0; i < fires; i++) {
      scatter(radius * random(1, 8));
      spawn(LOOK.fire, x + v.x * 0.05, y + v.y * 0.05, z + v.z * 0.05, v.x, v.y + 1.5, v.z + drift, radius * random(1.4, 2.7), random(0.7, 1.4));
    }
    sparks(LOOK.spark, 12 + Math.round(radius * 4), 16 + radius * 6, x, y, z, drift, 0.8 + radius * 0.35);
    sparks(LOOK.ember, 4 + Math.round(radius * 2), 9 + radius * 3, x, y, z, drift, 0.8 + radius * 0.3);
    for (let i = 0; i < chunks; i++) {
      scatter(random(6, 11) + radius * 2.4);
      const colour = PLATING[Math.floor(Math.random() * PLATING.length)];
      debris.spawn(x, y, z, v.x, v.y + 6, v.z + drift, radius * random(0.12, 0.34), colour);
    }
    if (y < radius * 2.5) splash(x, z, radius);
  }

  /** Shards of one colour, such as those of a broken shield. */
  function shatter(x, y, z, count, speed, drift, colour) {
    for (let i = 0; i < count; i++) {
      scatter(random(0.5, 1) * speed);
      debris.spawn(x, y, z, v.x, v.y + 3, v.z + drift, random(0.25, 0.7), colour);
    }
  }

  function splash(x, z, size) {
    spawn(surface.wave, x, 0.12, z, 0, 0, 0, size * 2.4);
    for (let i = 0; i < 5; i++) {
      spawn(surface.spray, x, 0.2, z, random(-3, 3) * size, random(6, 11) * Math.min(size, 2), random(-3, 3) * size, size * random(0.5, 1));
    }
  }

  function later(wait, x, y, z, radius, drift, final = false) {
    const slot = queue.find((s) => s.wait < 0);
    if (slot) Object.assign(slot, { wait, x, y, z, radius, drift, final });
  }

  /** Break-up of something huge: chain of blasts, a breath, then the core goes. */
  function collapse(x, y, z, radius, drift) {
    blast(x, y, z, radius * 0.55, drift, 14);
    for (let i = 0; i < 13; i++) {
      scatter(radius * random(0.5, 1.05));
      later(0.12 + i * 0.1, x + v.x, y + v.y * 0.7, z + v.z * 0.6 + 2, radius * random(0.2, 0.4), drift);
    }
    later(1.72, x, y, z, radius, drift, true);
  }

  function finale({ x, y, z, radius, drift }) {
    blast(x, y, z, radius * 1.15, drift, 34);
    shell.start(x, y, z, radius * 6.5, 1.15, true, drift);
    spawn(LOOK.shock, x, y, z, 0, 0, drift, radius * 7, 1.8);
    spawn(LOOK.shock, x, y, z, 0, 0, drift, radius * 4.4, 2.6);
    spawn(surface.wave, x, 0.15, z, 0, 0, drift, radius * 7, 1.6);
    sparks(LOOK.ember, 60, 46, x, y, z, drift, 2.6);
    for (let i = 0; i < 12; i++) {
      scatter(radius * 3.4);
      spawn(LOOK.fire, x + v.x * 0.1, y + v.y * 0.1, z + v.z * 0.1, v.x, v.y, v.z + drift, radius * random(1.2, 2), random(1.4, 2.2));
    }
  }

  return {
    /** What the ground is made of from now on. */
    over(ground) { surface = ground; },
    blast,
    shatter,
    collapse,
    sparks,
    splash,
    clear() {
      for (const s of queue) s.wait = -1;
    },
    update(dt) {
      for (const s of queue) {
        if (s.wait < 0) continue;
        s.wait -= dt;
        s.z += s.drift * dt;
        if (s.wait >= 0) continue;
        s.wait = -1;
        if (s.final) finale(s);
        else blast(s.x, s.y, s.z, s.radius, s.drift, 3);
      }
    },
  };
}
