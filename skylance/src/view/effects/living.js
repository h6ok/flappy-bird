/**
 * Effects of living creatures. Nothing burns or bleeds: they lose a glowing
 * ichor that turns into light, and dissolve into rising motes.
 *
 * What it reads from the rules:
 * - `living: true` on an enemy type in `ENEMIES`, or on the event itself, which
 *   wins. It selects these effects for `enemyHit`, `enemyDown`, `partDown`,
 *   `bossBurst` and `enemyFire`.
 * - `enemies[].spine`: `[{ x, y, z, radius }]` relative to the enemy, head
 *   first. Long bodies dissolve and shed water along it. Without it, `parts`
 *   and then the middle of the creature stand in.
 * - `enemyShots[].kind === 'spat'`: a glob; `splat { x, y, z, radius }` when it bursts.
 * - `ink { x, y, z, radius }`: a cloud of ink.
 * - `breach { id, x, z, radius }` and `dive { id, x, z, radius }`: something
 *   breaks through the surface, upwards or downwards. `radius` is that of the body.
 */
import { ENEMIES } from '../../sim/enemies.js';
import { COLOR, LOOK } from './styles.js';
import { prefersReducedMotion, random } from './timing.js';

/** Creatures at least this large dissolve bit by bit, along their body. */
export const HUGE = 5;
const MELT_TIME = 2.6;
const SHED_TIME = 2.4;
/** Points remembered of a body; longer spines are sampled. */
const POINTS = 40;

/** @returns {boolean} whether an event is about a creature of flesh */
export const isLiving = (event) => event.living ?? ENEMIES[event.enemy]?.living ?? false;

export function createLiving(particles, { sparks }) {
  const { spawn } = particles;
  // The last seen shape of the largest creature: it is gone from the state once it dies.
  const body = Array.from({ length: POINTS }, () => ({ x: 0, y: 0, z: 0, radius: 0 }));
  let bodyId = null;
  let count = 0;
  let melt = 0; // seconds left
  let meltDrift = 0;
  let shed = 0;
  let shedId = null;
  let due = 0;

  function remember(state) {
    let largest = null;
    for (const e of state.enemies) {
      if (!ENEMIES[e.type]?.living && !e.living) continue;
      if (e.radius >= HUGE && (!largest || e.radius > largest.radius)) largest = e;
    }
    if (!largest) return;
    const { spine, parts, x, y, z, radius } = largest;
    const shape = spine?.length ? spine : parts;
    bodyId = largest.id;
    count = shape?.length ? Math.min(POINTS, shape.length) : 1;
    for (let i = 0; i < count; i++) {
      const p = shape?.length ? shape[Math.floor((i * shape.length) / count)] : null;
      const to = body[i];
      to.x = x + (p?.x ?? 0);
      to.y = y + (p?.y ?? 0);
      to.z = z + (p?.z ?? 0);
      to.radius = p?.radius ?? radius * 0.6;
    }
  }

  /** Motes of light that drift up from a ball of `radius`. */
  function motes(amount, x, y, z, radius, drift, life = 1) {
    const size = 0.8 + radius * 0.3;
    for (let i = 0; i < amount; i++) {
      const a = random(0, Math.PI * 2);
      const h = random(-1, 1);
      const r = Math.sqrt(1 - h * h) * radius * random(0.5, 1);
      const dx = Math.cos(a) * r;
      const dz = Math.sin(a) * r;
      spawn(LOOK.soul, x + dx, Math.max(0.4, y + h * radius), z + dz, dx * 1.4, random(0.5, 3), dz * 0.8 + drift, size * random(0.55, 1.3), life * random(0.6, 1.25), i % 3 ? COLOR.ichor : COLOR.soul);
    }
  }

  function bubbles(amount, x, y, z, radius, drift) {
    for (let i = 0; i < amount; i++) {
      spawn(LOOK.bubble, x + random(-radius, radius), Math.max(0.3, y + random(-radius, radius)), z + random(-radius, radius), random(-2, 2), random(0, 2.5), drift, random(0.5, 1.5), random(0.6, 1.3));
    }
  }

  function hit({ x, y, z }) {
    // A ripple of light over the skin, and a few drops.
    spawn(LOOK.ripple, x, y, z + 1.4, 0, 0, 0, 0.75);
    spawn(LOOK.ripple, x, y, z + 1.4, 0, 0, 0, 0.4, 1.4, COLOR.soul);
    spawn(LOOK.flash, x, y, z + 1.6, 0, 0, 0, 1.3, 0.8, COLOR.ichor);
    sparks(LOOK.ichor, 7, 11, x, y, z + 1.4, 0, 0.8);
    if (y < 5) bubbles(2, x, y, z + 1, 0.6, 0);
  }

  /** A creature of ordinary size comes apart. */
  function burst(x, y, z, radius, drift) {
    const calm = prefersReducedMotion();
    spawn(LOOK.flash, x, y, z, 0, 0, drift, radius * (calm ? 1.6 : 2.6), 1.6, COLOR.ichor);
    spawn(LOOK.glow, x, y, z, 0, 0, drift, radius * 3.4, 1.5, COLOR.ichor);
    spawn(LOOK.ripple, x, y, z, 0, 0, drift, radius * 1.05, 1.2, COLOR.soul);
    motes(Math.min(34, 14 + Math.round(radius * 7)), x, y, z, radius * 0.8, drift);
    sparks(LOOK.ichor, Math.min(22, 8 + Math.round(radius * 4)), 9 + radius * 3, x, y, z, drift, 0.8 + radius * 0.25);
    bubbles(4 + Math.round(radius * 2), x, y, z, radius * 0.7, drift);
    if (y < radius * 2.5) ringOnWater(x, z, radius, 0);
  }

  function ringOnWater(x, z, size, drift) {
    spawn(LOOK.wave, x, 0.12, z, 0, 0, drift, size * 2.4, 1.3);
    for (let i = 0; i < 6; i++) spawn(LOOK.spray, x, 0.2, z, random(-3, 3) * size, random(5, 9) * Math.min(size, 2), random(-2, 2) * size + drift, size * random(0.4, 0.8));
  }

  function down(e, speed) {
    if (e.radius < HUGE) {
      burst(e.x, e.y, e.z, e.radius, e.radius > 2.5 ? -speed * 0.55 : 0);
      return;
    }
    if (e.id !== bodyId || count === 0) {
      count = 1;
      Object.assign(body[0], { x: e.x, y: e.y, z: e.z, radius: e.radius * 0.6 });
    }
    bodyId = null; // from here on the remembered shape drifts along by itself
    melt = MELT_TIME;
    meltDrift = -speed;
    due = 0;
    // At first the whole body holds its shape in light.
    const each = Math.ceil(160 / count);
    for (let i = 0; i < count; i++) {
      const { x, y, z, radius } = body[i];
      if (y < -radius) continue;
      const life = 1 + (1 - i / count) * 1.2;
      motes(each, x, y, z, radius, -speed, life);
      if (i % 2 === 0) spawn(LOOK.glow, x, y, z, 0, 0, -speed, radius * 2.6, life * 1.6, COLOR.ichor);
    }
    spawn(LOOK.ripple, e.x, e.y, e.z, 0, 0, -speed, e.radius * 2.2, 2.6, COLOR.soul);
  }

  /** The dissolving runs from the tail to the head, which goes last, in one soft pulse. */
  function dissolve(dt) {
    melt -= dt;
    const done = 1 - Math.max(0, melt) / MELT_TIME;
    for (let i = 0; i < count; i++) body[i].z += meltDrift * dt;
    due += dt * 42;
    for (; due > 1; due -= 1) {
      const at = Math.min(count - 1, Math.max(0, Math.round((1 - done) * (count - 1) + random(-0.12, 0.12) * count)));
      const p = body[at];
      if (p.y < -p.radius) continue;
      motes(7, p.x, p.y, p.z, p.radius, meltDrift);
      if (Math.random() < 0.3) {
        spawn(LOOK.ripple, p.x, p.y, p.z, 0, 0, meltDrift, p.radius, 1.6, COLOR.ichor);
        spawn(LOOK.glow, p.x, p.y, p.z, 0, 0, meltDrift, p.radius * 2.4, 1.6, COLOR.ichor);
      }
    }
    if (melt > 0) return;
    const { x, y, z, radius } = body[0];
    spawn(LOOK.glow, x, y, z, 0, 0, meltDrift, radius * (prefersReducedMotion() ? 3 : 6), 2.4, COLOR.soul);
    spawn(LOOK.ripple, x, y, z, 0, 0, meltDrift, radius * 5, 3, COLOR.soul);
    motes(60, x, y, z, radius * 1.3, meltDrift);
  }

  /** Water runs off whatever has just risen from the sea. */
  function runOff(dt, speed) {
    shed -= dt;
    if (bodyId !== shedId) return;
    const strength = Math.min(1, shed / 1.2);
    due += dt * 110 * Math.max(0, strength);
    for (; due > 1; due -= 1) {
      const p = body[Math.floor(Math.random() * count)];
      if (p.y < p.radius * 0.4) continue;
      const side = random(-1, 1) * p.radius;
      const low = p.y - p.radius * 0.6;
      spawn(LOOK.pour, p.x + side, low, p.z + p.radius * 0.7, side * 0.4, random(-3, 0), -speed, random(0.8, 1.8), Math.min(1.4, 0.5 + low * 0.08));
      if (Math.random() < 0.25) spawn(LOOK.mist, p.x + side, Math.max(0.6, low - 2), p.z, 0, -3, -speed, p.radius * 0.5, 0.8);
      if (Math.random() < 0.12) spawn(LOOK.wave, p.x + side, 0.12, p.z, 0, 0, -speed, random(0.8, 1.8));
    }
  }

  function burstWater(x, z, radius, speed, up) {
    // It keeps up with the ship for the most part: so does what made it.
    const drift = -speed * 0.8;
    const size = Math.max(0.6, radius);
    const many = Math.min(2, 0.4 + size * 0.27);
    for (let i = 0; i < 3; i++) spawn(LOOK.wave, x, 0.12 + i * 0.03, z, 0, 0, drift, size * (1.6 + i * 1.1), 1.3 + i * 0.5);
    for (let i = 0; i < 44 * many; i++) {
      const a = random(0, Math.PI * 2);
      const lift = random(0.35, 1) * (up ? 1 : 0.75);
      const out = random(1.2, 2.6) * size * (up ? 1 : 1.35);
      const [cx, sz] = [Math.cos(a), Math.sin(a)];
      spawn(LOOK.jet, x + cx * size * 0.8, 0.2, z + sz * size * 0.8, cx * out, lift * Math.sqrt(size) * (up ? 11 : 9), sz * out + drift, 0.6 + size * 0.24, random(0.8, 1.2));
    }
    for (let i = 0; i < 16 * many; i++) {
      const a = random(0, Math.PI * 2);
      spawn(LOOK.mist, x + Math.cos(a) * size * 0.7, random(0.4, 1.6), z + Math.sin(a) * size * 0.7, Math.cos(a) * size * 0.6, random(0.3, 1) * Math.sqrt(size) * (up ? 6.5 : 5), Math.sin(a) * size * 0.6 + drift, size * random(0.4, 0.85), random(0.8, 1.3));
    }
    bubbles(12 * many, x, 0.6, z, size, drift);
  }

  return {
    hit,
    down,
    part({ x, y, z, radius }, speed) {
      burst(x, y, z, Math.min(3, radius * 1.1), -speed);
      motes(16, x, y, z, radius, -speed);
    },
    throe({ x, y, z, radius }, speed) {
      motes(12, x, y, z, radius * 0.6, -speed);
      spawn(LOOK.ripple, x, y, z, 0, 0, -speed, radius * 0.9, 1.6, COLOR.ichor);
    },
    spit({ x, y, z }) {
      spawn(LOOK.ripple, x, y, z + 1.4, 0, 0, 0, 0.9, 0.8, COLOR.hostile);
      sparks(LOOK.drip, 7, 7, x, y, z + 1.4, 6);
    },
    splat({ x, y, z, radius = 1 }) {
      const wet = y < 1.5;
      spawn(LOOK.ripple, x, wet ? 0.6 : y, z, 0, 0, 0, radius * 1.4, 0.9, COLOR.hostile);
      sparks(LOOK.drip, 12, 10, x, Math.max(0.4, y), z, 0, radius * 1.1);
      bubbles(5, x, y, z, radius * 0.6, 0);
      if (wet) ringOnWater(x, z, radius, 0);
    },
    ink({ x, y, z, radius }, speed) {
      // Thin enough to see a target through, and gone within three seconds.
      const drift = -speed * 0.95;
      for (let i = 0; i < 16; i++) {
        const a = random(0, Math.PI * 2);
        const r = Math.sqrt(Math.random()) * radius * 0.7;
        spawn(LOOK.ink, x + Math.cos(a) * r, Math.max(0.5, y + Math.sin(a) * r * 0.7), z + random(-1, 1) * radius * 0.4, Math.cos(a) * radius * 0.22, Math.sin(a) * radius * 0.18, drift, radius * random(0.4, 0.65), random(0.75, 1.2));
      }
      motes(8, x, y, z, radius * 0.8, drift);
    },
    breach({ id, x, z, radius }, speed) {
      burstWater(x, z, radius, speed, true);
      if (radius < HUGE) return;
      shed = SHED_TIME;
      shedId = id;
      due = 0;
    },
    dive: ({ x, z, radius }, speed) => burstWater(x, z, radius, speed, false),
    /** A glob in flight loses drops. */
    drip(s, dt) {
      if (Math.random() < dt * 16) spawn(LOOK.drip, s.x, s.y - 0.3, s.z, random(-1, 1), -1, s.vz * 0.4, 0.8);
    },
    clear() {
      melt = shed = count = 0;
      bodyId = shedId = null;
    },
    update(dt, state, speed) {
      if (dt === 0) return;
      if (melt > 0) dissolve(dt);
      else {
        remember(state);
        if (shed > 0) runOff(dt, speed);
      }
    },
  };
}
