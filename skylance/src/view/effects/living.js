/**
 * Effects of living creatures. Nothing burns or bleeds: they lose a glowing
 * ichor that turns into light, and dissolve into rising motes. Insects shed
 * shimmering wing scales as well, plants lose sap, leaves and pollen. Creatures
 * of the storm lose their charge, which jumps between what is left of them.
 *
 * What it reads from the rules:
 * - `living: true`, `'insect'`, `'plant'`, `'storm'` (rays, eels) or `'jelly'` on
 *   an enemy type in `ENEMIES`, or on the event itself, which wins. It selects these effects for `enemyHit`, `enemyDown`, `partDown`,
 *   `bossBurst` and `enemyFire`.
 * - `enemies[].spine`: `[{ x, y, z, radius }]` relative to the enemy, head
 *   first. Long bodies dissolve and shed water along it. Without it, `parts`
 *   and then the middle of the creature stand in.
 * - `enemyShots[].kind === 'spat'`: a glob; `splat { x, y, z, radius }` when it bursts.
 * - `ink { x, y, z, radius }`: a cloud of ink.
 * - `breach { id, x, z, radius }` and `dive { id, x, z, radius }`: something
 *   breaks through the surface, upwards or downwards. `radius` is that of the body.
 *   In the valley the surface is soil.
 * - `spores { x, y, z, radius }`: a cloud of spores bursts, and dusts the craft if it is close.
 * - `silk { x, y, z, radius }`: a net or cocoon tears; `enemyShots[].kind === 'silk'`
 *   draws a thread behind a shot.
 */
import { ENEMIES } from '../../sim/enemies.js';
import { beat, drawArc } from './arcs.js';
import { COLOR, LOOK } from './styles.js';
import { surfaceOf } from './surface.js';
import { prefersReducedMotion, random } from './timing.js';

/** Creatures at least this large dissolve bit by bit, along their body. */
export const HUGE = 5;
const MELT_TIME = 2.6;
const SHED_TIME = 2.4;
/** Points remembered of a body; longer spines are sampled. */
const POINTS = 40;

/** What a creature is made of: the colours it dissolves into, and what flies off it. */
const FLESH = {
  sea: { ichor: COLOR.ichor, soul: COLOR.soul, drops: LOOK.ichor },
  insect: { ichor: COLOR.honey, soul: COLOR.cream, drops: LOOK.ichor, bits: LOOK.scale, tints: [[1.5, 1.2, 1.9], [0.7, 1.3, 1.9], [1.7, 1.5, 1.1]] },
  plant: { ichor: COLOR.sap, soul: COLOR.cream, drops: LOOK.sap, bits: LOOK.petal, tints: [[0.2, 0.42, 0.12], [0.36, 0.55, 0.14], [0.95, 0.55, 0.62]] },
  storm: { ichor: COLOR.volt, soul: COLOR.soul, drops: LOOK.arc, charged: true },
  jelly: { ichor: COLOR.spent, soul: COLOR.soul, drops: LOOK.arc, bits: LOOK.silk, tints: [COLOR.soul], hollow: true },
};

/** Pieces that a charge jumps between, and how long it lasts. */
const PIECES = 14;
const CHARGE_TIME = 0.85;

/** @returns {boolean | string} whether an event is about a living creature, and which sort */
export const isLiving = (event) => event.living ?? ENEMIES[event.enemy]?.living ?? false;

export function createLiving(particles, { sparks }, { beams, husks } = {}) {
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
  let surface = surfaceOf();
  let flesh = FLESH.sea; // of the creature the current event is about
  let bodyFlesh = FLESH.sea;

  const pieces = Array.from({ length: PIECES }, () => ({ left: 0, group: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0 }));
  let nextPiece = 0;
  let groups = 0;

  function scatterCharge(x, y, z, radius, drift, amount) {
    groups += 1;
    for (let i = 0; i < amount; i++) {
      const a = ((i + Math.random() * 0.6) / amount) * Math.PI * 2;
      const pace = random(1.5, 3.4) * (1 + radius * 0.5);
      Object.assign(pieces[nextPiece], {
        left: CHARGE_TIME * random(0.8, 1.15), group: groups, x, y, z, vx: Math.cos(a) * pace, vy: Math.sin(a) * pace, vz: random(-1, 1) * pace + drift, size: 0.2 + radius * 0.09,
      });
      nextPiece = (nextPiece + 1) % PIECES;
    }
  }

  /** Every piece reaches for the next one of the same creature. */
  function jump(dt, time) {
    let last = null;
    for (const p of pieces) {
      if (p.left <= 0) continue;
      p.left -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 3 * dt;
      const k = Math.min(1, Math.max(0, p.left) / 0.5);
      beams?.glow(p.x, p.y, p.z, p.size * (1 + k), COLOR.volt, k * 0.8);
      if (beams && last?.group === p.group) drawArc(beams, last.x, last.y, last.z, p.x, p.y, p.z, beat(time) + p.size * 31 + p.group, 0.06 + p.size * 0.1, k);
      last = p;
    }
  }

  /** The body of a dissolving giant: its charge runs along it, less and less. */
  function runAlong(time) {
    if (!beams || !bodyFlesh.charged || count < 2) return;
    const left = Math.max(0, melt) / MELT_TIME;
    const reach = Math.max(1, Math.floor(left * (count - 1)));
    const now = beat(time);
    for (let i = 0; i < 5; i++) {
      const from = body[(now * 7 + i * 11) % reach];
      const to = body[Math.min(reach, ((now * 7 + i * 11) % reach) + 3)];
      const side = i % 2 ? 1 : -1;
      drawArc(beams, from.x, from.y + from.radius * side, from.z, to.x, to.y - to.radius * side, to.z, now + i * 17, 0.12, left);
    }
  }

  const madeOf = (e) => { flesh = FLESH[isLiving(e)] ?? FLESH.sea; };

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
    bodyFlesh = FLESH[largest.living ?? ENEMIES[largest.type]?.living] ?? FLESH.sea;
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
      spawn(LOOK.soul, x + dx, Math.max(0.4, y + h * radius), z + dz, dx * 1.4, random(0.5, 3), dz * 0.8 + drift, size * random(0.55, 1.3), life * random(0.6, 1.25), i % 3 ? flesh.ichor : flesh.soul);
    }
  }

  /** Wing scales, leaves or petals that whirl off and flutter down. */
  function flutter(amount, x, y, z, radius, speed, drift, size = 1) {
    if (!flesh.bits) return;
    for (let i = 0; i < amount; i++) {
      const a = random(0, Math.PI * 2);
      const out = random(0.3, 1);
      spawn(flesh.bits, x + Math.cos(a) * radius * out, Math.max(0.3, y + Math.sin(a) * radius * out), z + random(-1, 1) * radius, Math.cos(a) * speed * out, Math.sin(a) * speed * out + 1.5, random(-0.6, 0.6) * speed + drift, size * random(0.7, 1.5), random(0.7, 1.3), flesh.tints[i % flesh.tints.length]);
    }
  }

  function bubbles(amount, x, y, z, radius, drift) {
    if (!surface.wet) return;
    for (let i = 0; i < amount; i++) {
      spawn(LOOK.bubble, x + random(-radius, radius), Math.max(0.3, y + random(-radius, radius)), z + random(-radius, radius), random(-2, 2), random(0, 2.5), drift, random(0.5, 1.5), random(0.6, 1.3));
    }
  }

  function hit(e) {
    madeOf(e);
    const { x, y, z } = e;
    // A ripple of light over the skin, and a few drops.
    spawn(LOOK.ripple, x, y, z + 1.4, 0, 0, 0, 0.75, 1, flesh.ichor);
    spawn(LOOK.ripple, x, y, z + 1.4, 0, 0, 0, 0.4, 1.4, flesh.soul);
    spawn(LOOK.flash, x, y, z + 1.6, 0, 0, 0, 1.3, 0.8, flesh.ichor);
    sparks(flesh.drops, 7, 11, x, y, z + 1.4, 0, 0.8, flesh.ichor);
    flutter(5, x, y, z + 1.4, 0.4, 6, 0);
    if (y < 5) bubbles(2, x, y, z + 1, 0.6, 0);
  }

  /** A creature of ordinary size comes apart. */
  function burst(x, y, z, radius, drift) {
    const calm = prefersReducedMotion();
    spawn(LOOK.flash, x, y, z, 0, 0, drift, radius * (calm ? 1.6 : 2.6), 1.6, flesh.ichor);
    spawn(LOOK.glow, x, y, z, 0, 0, drift, radius * 3.4, 1.5, flesh.ichor);
    spawn(LOOK.ripple, x, y, z, 0, 0, drift, radius * 1.05, 1.2, flesh.soul);
    motes(Math.min(34, 14 + Math.round(radius * 7)), x, y, z, radius * 0.8, drift);
    sparks(flesh.drops, Math.min(22, 8 + Math.round(radius * 4)), 9 + radius * 3, x, y, z, drift, 0.8 + radius * 0.25, flesh.ichor);
    flutter(Math.min(30, 12 + Math.round(radius * 6)), x, y, z, radius * 0.6, 8 + radius * 2, drift, 0.8 + radius * 0.25);
    if (flesh.charged) scatterCharge(x, y, z, radius, drift, Math.min(7, 4 + Math.round(radius)));
    if (flesh.hollow) husks?.leave(x, y, z, radius, drift);
    if (flesh === FLESH.plant) cloud(x, y, z, radius * 1.3, drift, 6);
    bubbles(4 + Math.round(radius * 2), x, y, z, radius * 0.7, drift);
    if (y < radius * 2.5) ringOnGround(x, z, radius, 0);
  }

  function ringOnGround(x, z, size, drift) {
    spawn(surface.wave, x, 0.12, z, 0, 0, drift, size * 2.4, 1.3);
    for (let i = 0; i < 6; i++) spawn(surface.spray, x, 0.2, z, random(-3, 3) * size, random(5, 9) * Math.min(size, 2), random(-2, 2) * size + drift, size * random(0.4, 0.8));
  }

  function down(e, speed) {
    madeOf(e);
    if (e.radius < HUGE) {
      burst(e.x, e.y, e.z, e.radius, e.radius > 2.5 ? -speed * 0.55 : 0);
      return;
    }
    if (e.id !== bodyId || count === 0) {
      count = 1;
      Object.assign(body[0], { x: e.x, y: e.y, z: e.z, radius: e.radius * 0.6 });
    }
    bodyFlesh = flesh;
    if (flesh.hollow) husks?.leave(e.x, e.y, e.z, e.radius, -speed);
    bodyId = null; // from here on the remembered shape drifts along by itself
    melt = MELT_TIME;
    meltDrift = -speed;
    due = 0;
    // At first the whole body holds its shape in light.
    const each = Math.ceil((flesh.hollow ? 60 : 160) / count);
    for (let i = 0; i < count; i++) {
      const { x, y, z, radius } = body[i];
      if (y < -radius) continue;
      const life = 1 + (1 - i / count) * 1.2;
      motes(each, x, y, z, radius, -speed, life);
      flutter(Math.ceil(50 / count), x, y, z, radius, 4 + radius * 2, -speed, 1.3 + radius * 0.3);
      if (i % 2 === 0) spawn(LOOK.glow, x, y, z, 0, 0, -speed, radius * 2.6, life * 1.6, flesh.ichor);
    }
    spawn(LOOK.ripple, e.x, e.y, e.z, 0, 0, -speed, e.radius * 2.2, 2.6, flesh.soul);
  }

  /** The dissolving runs from the tail to the head, which goes last, in one soft pulse. */
  function dissolve(dt) {
    flesh = bodyFlesh;
    melt -= dt;
    const done = 1 - Math.max(0, melt) / MELT_TIME;
    for (let i = 0; i < count; i++) body[i].z += meltDrift * dt;
    due += dt * (bodyFlesh.hollow ? 14 : 42);
    for (; due > 1; due -= 1) {
      const at = Math.min(count - 1, Math.max(0, Math.round((1 - done) * (count - 1) + random(-0.12, 0.12) * count)));
      const p = body[at];
      if (p.y < -p.radius) continue;
      motes(7, p.x, p.y, p.z, p.radius, meltDrift);
      flutter(2, p.x, p.y, p.z, p.radius, 7, meltDrift, 1.3 + p.radius * 0.3);
      if (Math.random() < 0.3) {
        spawn(LOOK.ripple, p.x, p.y, p.z, 0, 0, meltDrift, p.radius, 1.6, flesh.ichor);
        spawn(LOOK.glow, p.x, p.y, p.z, 0, 0, meltDrift, p.radius * 2.4, 1.6, flesh.ichor);
      }
    }
    if (melt > 0 || bodyFlesh.hollow) return; // a hollow one just goes dim
    const { x, y, z, radius } = body[0];
    spawn(LOOK.glow, x, y, z, 0, 0, meltDrift, radius * (prefersReducedMotion() ? 3 : 6), 2.4, flesh.soul);
    spawn(LOOK.ripple, x, y, z, 0, 0, meltDrift, radius * 5, 3, flesh.soul);
    motes(60, x, y, z, radius * 1.3, meltDrift);
  }

  /** Water runs off whatever has just risen from the sea, soil off what has dug itself out. */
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
      spawn(surface.pour, p.x + side, low, p.z + p.radius * 0.7, side * 0.4, random(-3, 0), -speed, random(0.8, 1.8), Math.min(1.4, 0.5 + low * 0.08));
      if (Math.random() < 0.25) spawn(surface.mist, p.x + side, Math.max(0.6, low - 2), p.z, 0, -3, -speed, p.radius * 0.5, 0.8);
      if (Math.random() < 0.12) spawn(surface.wave, p.x + side, 0.12, p.z, 0, 0, -speed, random(0.8, 1.8));
    }
  }

  function burstGround(x, z, radius, speed, up) {
    // It keeps up with the ship for the most part: so does what made it.
    const drift = -speed * 0.8;
    const size = Math.max(0.6, radius);
    const many = Math.min(2, 0.4 + size * 0.27);
    for (let i = 0; i < 3; i++) spawn(surface.wave, x, 0.12 + i * 0.03, z, 0, 0, drift, size * (1.6 + i * 1.1), 1.3 + i * 0.5);
    for (let i = 0; i < 44 * many; i++) {
      const a = random(0, Math.PI * 2);
      const lift = random(0.35, 1) * (up ? 1 : 0.75);
      const out = random(1.2, 2.6) * size * (up ? 1 : 1.35);
      const [cx, sz] = [Math.cos(a), Math.sin(a)];
      spawn(surface.jet, x + cx * size * 0.8, 0.2, z + sz * size * 0.8, cx * out, lift * Math.sqrt(size) * (up ? 11 : 9), sz * out + drift, 0.6 + size * 0.24, random(0.8, 1.2));
    }
    for (let i = 0; i < 16 * many; i++) {
      const a = random(0, Math.PI * 2);
      spawn(surface.mist, x + Math.cos(a) * size * 0.7, random(0.4, 1.6), z + Math.sin(a) * size * 0.7, Math.cos(a) * size * 0.6, random(0.3, 1) * Math.sqrt(size) * (up ? 6.5 : 5), Math.sin(a) * size * 0.6 + drift, size * random(0.4, 0.85), random(0.8, 1.3));
    }
    bubbles(12 * many, x, 0.6, z, size, drift);
  }

  /** Spores or pollen in a thin cloud, with bright grains in it. */
  function cloud(x, y, z, radius, drift, puffs) {
    for (let i = 0; i < puffs; i++) {
      const a = random(0, Math.PI * 2);
      const r = Math.sqrt(Math.random()) * radius * 0.6;
      spawn(LOOK.puff, x + Math.cos(a) * r, Math.max(0.5, y + Math.sin(a) * r), z + random(-0.4, 0.4) * radius, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3, drift, radius * random(0.35, 0.6), random(0.7, 1.2));
    }
    for (let i = 0; i < puffs * 4; i++) {
      const a = random(0, Math.PI * 2);
      const out = random(0.3, 1) * radius;
      spawn(LOOK.pollen, x + Math.cos(a) * out * 0.3, Math.max(0.4, y + Math.sin(a) * out * 0.3), z + random(-0.3, 0.3) * radius, Math.cos(a) * out * 1.6, Math.sin(a) * out * 1.6, random(-1, 1) * radius + drift, random(0.7, 1.8), random(0.7, 1.4));
    }
  }

  return {
    /** What the ground is made of from now on. */
    over(ground) { surface = ground; },
    hit,
    down,
    part(e, speed) {
      madeOf(e);
      const { x, y, z, radius } = e;
      burst(x, y, z, Math.min(3, radius * 1.1), -speed);
      motes(16, x, y, z, radius, -speed);
    },
    throe(e, speed) {
      madeOf(e);
      const { x, y, z, radius } = e;
      motes(12, x, y, z, radius * 0.6, -speed);
      spawn(LOOK.ripple, x, y, z, 0, 0, -speed, radius * 0.9, 1.6, flesh.ichor);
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
      if (wet) ringOnGround(x, z, radius, 0);
    },
    ink({ x, y, z, radius }, speed) {
      // Thin enough to see a target through, and gone within three seconds.
      const drift = -speed * 0.95;
      for (let i = 0; i < 16; i++) {
        const a = random(0, Math.PI * 2);
        const r = Math.sqrt(Math.random()) * radius * 0.7;
        spawn(LOOK.ink, x + Math.cos(a) * r, Math.max(0.5, y + Math.sin(a) * r * 0.7), z + random(-1, 1) * radius * 0.4, Math.cos(a) * radius * 0.22, Math.sin(a) * radius * 0.18, drift, radius * random(0.4, 0.65), random(0.75, 1.2));
      }
      flesh = FLESH.sea;
      motes(8, x, y, z, radius * 0.8, drift);
    },
    spores({ x, y, z, radius }, speed) {
      const drift = -speed * 0.9;
      cloud(x, y, z, radius, drift, 12);
      spawn(LOOK.ripple, x, y, z, 0, 0, drift, radius * 0.7, 1.5, COLOR.pollen);
      spawn(LOOK.glow, x, y, z, 0, 0, drift, radius * 1.5, 1.4, COLOR.pollen);
    },
    silk({ x, y, z, radius }, speed) {
      // Threads spring apart, hang in the air and sink.
      for (let i = 0; i < 26; i++) {
        const a = random(0, Math.PI * 2);
        const out = random(0.4, 1) * radius * 5;
        spawn(LOOK.silk, x, y, z, Math.cos(a) * out, Math.sin(a) * out, random(-0.5, 0.5) * out - speed, 1 + radius * 0.12, random(0.7, 1.3));
      }
    },
    breach({ id, x, z, radius }, speed) {
      burstGround(x, z, radius, speed, true);
      if (radius < HUGE) return;
      shed = SHED_TIME;
      shedId = id;
      due = 0;
    },
    dive: ({ x, z, radius }, speed) => burstGround(x, z, radius, speed, false),
    /** A glob in flight loses drops. */
    drip(s, dt) {
      if (Math.random() < dt * 16) spawn(LOOK.drip, s.x, s.y - 0.3, s.z, random(-1, 1), -1, s.vz * 0.4, 0.8);
    },
    clear() {
      melt = shed = count = 0;
      bodyId = shedId = null;
      for (const p of pieces) p.left = 0;
    },
    update(dt, state, speed, time = 0) {
      jump(dt, time);
      if (melt > 0) runAlong(time);
      if (dt === 0) return;
      if (melt > 0) dissolve(dt);
      else {
        remember(state);
        if (shed > 0) runOff(dt, speed);
      }
    },
  };
}
