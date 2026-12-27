/** Shots, explosions and other short-lived effects. */
import { beat, drawArc, jitter } from './effects/arcs.js';
import { createBlastShell } from './effects/blast-shell.js';
import { BEAM } from './effects/beams.js';
import { boltLength } from './effects/bolts.js';
import { createDebris } from './effects/debris.js';
import { createExplosions } from './effects/explosions.js';
import { createFlashes } from './effects/flashes.js';
import { createHusks } from './effects/husks.js';
import { createLightning } from './effects/lightning.js';
import { createLiving, isLiving } from './effects/living.js';
import { sharedPools } from './effects/shared.js';
import { createSpores } from './effects/spores.js';
import { COLOR, LOOK } from './effects/styles.js';
import { surfaceOf } from './effects/surface.js';
import { createClock, prefersReducedMotion, random } from './effects/timing.js';
import { createWeather } from './effects/weather.js';

const SHIELD_GLASS = 0x7fe6ff;
const BIG = 5; // enemies at least this large break up in stages

export function createEffects(scene) {
  const { particles, beams } = sharedPools(scene);
  const shell = createBlastShell(scene);
  const debris = createDebris(scene, (x, z, size) => explosions.splash(x, z, Math.min(1.2, size * 1.6)));
  const explosions = createExplosions(particles, debris, shell);
  const husks = createHusks(scene);
  const living = createLiving(particles, explosions, { beams, husks });
  const flashes = createFlashes();
  const lightning = createLightning(particles, beams, flashes, explosions);
  const weather = createWeather(scene);
  const spores = createSpores(scene);
  const clock = createClock();
  let surface = surfaceOf();
  let speed = 0; // of the ship, for things that move along with it
  let twin = false;

  function drawShots(state, dt, time) {
    for (const s of state.shots) {
      const charge = s.kind === 'charge';
      const v = Math.hypot(s.vx, s.vy, s.vz) || 1;
      const length = charge ? 3.6 : boltLength(state.player.z, s.z);
      const k = length / v;
      if (charge) {
        beams.add(BEAM.CHARGE, s.x, s.y, s.z, 1.5, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, 0.35, COLOR.charge, 1.1);
        const steps = Math.min(6, Math.ceil((v * dt) / 1.4));
        for (let i = 0; i < steps; i++) {
          const back = (dt * i) / steps;
          particles.spawn(LOOK.trail, s.x - s.vx * back, s.y - s.vy * back, s.z - s.vz * back, random(-2, 2), random(-2, 2), 0);
          if (i % 2 === 0) particles.spawn(LOOK.arc, s.x, s.y, s.z, random(-9, 9), random(-9, 9), s.vz * 0.6, 1.3, 1, COLOR.charge);
        }
      } else {
        const radius = twin ? 0.36 : 0.44;
        beams.add(BEAM.BOLT, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, radius * 0.8, s.x, s.y, s.z, radius, twin ? COLOR.laserTwin : COLOR.laser, 1);
      }
    }
    for (const s of state.enemyShots) {
      const v = Math.hypot(s.vx, s.vy, s.vz) || 1;
      if (s.deflected) {
        const k = 6 / v;
        beams.add(BEAM.BOLT, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, 0.1, s.x, s.y, s.z, 0.4, COLOR.deflected, 1);
        continue;
      }
      const k = 4.5 / v;
      const radius = s.heavy ? 1.7 : 1.04;
      if (s.kind === 'spat') {
        living.drip(s, dt);
        beams.add(BEAM.GLOB, s.x, s.y, s.z, radius * 1.25, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, radius * 0.3, COLOR.hostile, 1, (s.id % 7) / 7);
        continue;
      }
      if (s.kind === 'spark') {
        // Ball lightning: arcs lick around the same head that all hostile fire has.
        const seed = beat(time) + s.id * 7;
        for (let i = 0; i < 2; i++) drawArc(beams, s.x + jitter(seed + i) * radius, s.y + jitter(seed + i + 9) * radius, s.z, s.x + jitter(seed + i + 3) * radius * 2.1, s.y + jitter(seed + i + 6) * radius * 2.1, s.z, seed + i * 13, 0.05, 0.8);
      } else if (s.kind === 'silk') {
        // The thread it is drawn on; the head is that of all hostile fire.
        const back = 0.42;
        beams.add(BEAM.GLOW, s.x, s.y, s.z, 0.2, s.x - s.vx * back, s.y - s.vy * back, s.z - s.vz * back, 0.05, COLOR.cream, 0.5);
      }
      beams.add(BEAM.HOSTILE, s.x, s.y, s.z, radius, s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, radius * 0.3, COLOR.hostile, 1, (s.id % 7) / 7 + (s.heavy ? 1 : 0));
    }
  }

  /** Radiating pickup glitter that keeps pace with the ship. */
  function pickup({ x, y, z, item }) {
    const tint = COLOR[item === 'laser' ? 'upgrade' : item] ?? COLOR.ring;
    const drift = -speed;
    particles.spawn(LOOK.shock, x, y, z, 0, 0, drift, 3, 1, tint);
    particles.spawn(LOOK.shock, x, y, z, 0, 0, drift, 1.8, 1.5, tint);
    particles.spawn(LOOK.glow, x, y, z, 0, 0, drift, 5, 0.8, tint);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = random(5, 13);
      particles.spawn(LOOK.mote, x + Math.cos(a), y + Math.sin(a), z, Math.cos(a) * r, Math.sin(a) * r, drift + random(-3, 6), 1, random(0.7, 1.4), tint);
    }
  }

  function bomb({ x, y, z, radius }) {
    const drift = -speed * 0.5;
    shell.start(x, y, z, radius * 0.95, 1.15, false, drift);
    particles.spawn(LOOK.flash, x, y, z, 0, 0, drift, prefersReducedMotion() ? 10 : 24, 1.6, COLOR.plasma);
    particles.spawn(LOOK.glow, x, y, z, 0, 0, drift, 34, 1.6, COLOR.plasma);
    particles.spawn(LOOK.shock, x, y, z, 0, 0, drift, radius * 0.95, 1.7, COLOR.bombRing);
    particles.spawn(LOOK.shock, x, y, z, 0, 0, drift, radius * 0.5, 2.4, COLOR.bombCore);
    particles.spawn(surface.wave, x, 0.15, z, 0, 0, drift, radius * 1.1, 1.5);
    explosions.sparks(LOOK.spark, 70, 75, x, y, z, drift, 3, COLOR.plasma);
    for (let i = 0; i < 14; i++) {
      const a = random(0, Math.PI * 2);
      const r = random(4, 22);
      particles.spawn(LOOK.fire, x, y, z, Math.cos(a) * r, Math.sin(a) * r, drift + random(-10, 10), random(5, 9), random(1, 1.7), i % 2 ? COLOR.plasma : COLOR.fire);
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      particles.spawn(surface.spray, x + Math.cos(a) * 6, 0.3, z + Math.sin(a) * 6, Math.cos(a) * 34, random(7, 13), Math.sin(a) * 34 + drift, 3, 1.8);
    }
  }

  const reactions = {
    start({ stage }) {
      surface = surfaceOf(stage);
      explosions.over(surface);
      living.over(surface);
      spores.show(stage === 'valley');
      particles.clear();
      debris.clear();
      explosions.clear();
      living.clear();
      husks.clear();
      lightning.clear();
      flashes.clear();
      shell.clear();
    },
    enemyDown(e) {
      if (isLiving(e)) {
        living.down(e, speed);
        return;
      }
      const radius = e.radius;
      if (radius >= BIG) explosions.collapse(e.x, e.y, e.z, radius, -speed);
      // Mines go off in clusters around the aim point, so each stays smaller.
      else explosions.blast(e.x, e.y, e.z, radius * (e.enemy === 'mine' ? 0.85 : 1.25), radius > 2.5 ? -speed * 0.55 : 0, 5 + Math.round(radius * 3));
    },
    partDown(e) {
      if (isLiving(e)) {
        living.part(e, speed);
        return;
      }
      const { x, y, z, radius } = e;
      const size = Math.min(3, radius * 1.2);
      explosions.blast(x, y, z, size, -speed, 14);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed, size * 3.6, 1.5, COLOR.bomb);
      explosions.sparks(LOOK.ember, 14, 26, x, y, z, -speed, 1.8);
    },
    bossBurst(e) {
      if (isLiving(e)) living.throe(e, speed);
      else explosions.blast(e.x, e.y, e.z, e.radius * 0.55, -speed, 2);
    },
    splat: (e) => living.splat(e),
    ink: (e) => living.ink(e, speed),
    spores: (e) => living.spores(e, speed),
    silk: (e) => living.silk(e, speed),
    leader: lightning.leader,
    strike: (e) => lightning.strike(e, surface),
    breach: (e) => living.breach(e, speed),
    dive: (e) => living.dive(e, speed),
    mineBlast({ x, y, z, radius }) {
      // The fireball comes with `enemyDown`; this shows how far the blast reaches.
      particles.spawn(LOOK.shock, x, y, z, 0, 0, 0, radius * 0.5, 1.4, COLOR.hostile);
      explosions.sparks(LOOK.spark, 24, radius * 5, x, y, z, 0, 1.8, COLOR.hostile);
    },
    shieldHit({ x, y, z }) {
      // Large and cool, unlike the green sparks of a hit that counts.
      explosions.sparks(LOOK.arc, 14, 24, x, y, z + 3, -speed, 3);
      particles.spawn(LOOK.shock, x, y, z + 3, 0, 0, -speed, 2.8, 0.7, COLOR.plasma);
      particles.spawn(LOOK.glow, x, y, z + 3, 0, 0, -speed, 4, 0.4, COLOR.plasma);
    },
    shieldDown({ x, y, z }) {
      explosions.sparks(LOOK.arc, 40, 36, x, y, z, -speed, 5, COLOR.plasma);
      particles.spawn(LOOK.flash, x, y, z, 0, 0, -speed, 9, 1.2, COLOR.plasma);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed, 9, 1.5, COLOR.plasma);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed, 5, 2, COLOR.bombRing);
      explosions.shatter(x, y, z + 2, 16, 12, -speed, SHIELD_GLASS);
    },
    enemyHit(e) {
      if (isLiving(e)) {
        living.hit(e);
        return;
      }
      const { x, y, z } = e;
      explosions.sparks(LOOK.hit, 7, 15, x, y, z + 1.5, 0);
      particles.spawn(LOOK.flash, x, y, z + 1.6, 0, 0, 0, 1.7, 0.7);
    },
    spark({ x, y, z }) {
      explosions.sparks(LOOK.hit, 9, 13, x, y, z + 0.4, 9);
      particles.spawn(LOOK.flash, x, y, z + 0.5, 0, 0, 0, 1.5, 0.7);
      particles.spawn(LOOK.smoke, x, y, z + 0.5, 0, 1, 3, 0.6, 0.5);
    },
    chargeBlast({ x, y, z, radius }) {
      particles.spawn(LOOK.flash, x, y, z, 0, 0, 0, radius * (prefersReducedMotion() ? 0.8 : 1.7), 1.2, COLOR.charge);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, 0, radius, 1.1, COLOR.charge);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, 0, radius * 0.6, 1.6, COLOR.upgrade);
      for (let i = 0; i < 9; i++) {
        particles.spawn(LOOK.fire, x, y, z, random(-20, 20), random(-20, 20), random(-20, 20), radius * random(0.3, 0.55), random(0.6, 1), COLOR.charge);
      }
      explosions.sparks(LOOK.hit, 30, 48, x, y, z, 0, 2, COLOR.charge);
    },
    bomb,
    item: pickup,
    enemyFire(e) {
      if (isLiving(e)) living.spit(e);
      else particles.spawn(LOOK.flash, e.x, e.y, e.z + 1.5, 0, 0, 0, 2, 0.9, COLOR.hostile);
    },
    deflect({ x, y, z }) {
      particles.spawn(LOOK.flash, x, y, z, 0, 0, -speed, 2.4, 1, COLOR.deflected);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed, 1.1, 0.7, COLOR.deflected);
      explosions.sparks(LOOK.arc, 14, 22, x, y, z, -speed, 1.6);
    },
    playerHit({ x, y, z }) {
      particles.spawn(LOOK.flash, x, y, z, 0, 0, -speed, 2, 1, COLOR.fire);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed, 2.2, 0.8, COLOR.bomb);
      explosions.sparks(LOOK.spark, 18, 17, x, y, z, -speed);
      for (let i = 0; i < 4; i++) particles.spawn(LOOK.damage, x, y, z, random(-4, 4), random(-2, 5), -speed * 0.8, 1.2);
    },
    playerDown({ x, y, z }) {
      // Kept low: the next craft needs a clear view of the reticle.
      explosions.blast(x, y - 0.6, z, 1.15, -speed * 0.8, 18);
      particles.spawn(LOOK.shock, x, y, z, 0, 0, -speed * 0.8, 7, 1.2, COLOR.plasma);
    },
  };

  return {
    update(state, dt, time) {
      const elapsed = clock(dt, time);
      speed = state.status === 'over' ? 0 : state.speed;
      twin = state.player.laserLevel > 1;
      explosions.update(elapsed);
      debris.update(elapsed);
      shell.update(elapsed);
      flashes.update(elapsed);
      weather.update(state, elapsed);
      spores.update(state, elapsed);
      drawShots(state, elapsed, time);
      // After the shots: if the pool of beams runs out, it is decoration that goes.
      living.update(elapsed, state, speed, time);
      husks.update(elapsed);
      lightning.update(elapsed);
      particles.update(elapsed);
      beams.flush(time);
    },
    onEvent(event) {
      weather.onEvent(event);
      reactions[event.type]?.(event);
    },
  };
}
