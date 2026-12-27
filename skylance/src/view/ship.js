/** The player's craft: turns the simulated state into expressive motion and light. */
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { clamp, damp } from '../core/math.js';
import { beat, drawArc, jitter } from './effects/arcs.js';
import { BEAM } from './effects/beams.js';
import { skyLight } from './effects/flashes.js';
import { sharedPools } from './effects/shared.js';
import { COLOR, LOOK } from './effects/styles.js';
import { surfaceOf } from './effects/surface.js';
import { createClock, prefersReducedMotion, random, smoothstep } from './effects/timing.js';
import { RELAUNCH, VICTORY, fallOffset, fallTime, relaunchOffset, victoryOffset } from './ship/flourish.js';
import { buildModel } from './ship/model.js';
import { createPollen } from './ship/pollen.js';
import { createSea } from './ship/sea.js';
import { lookThroughTo } from './ship/see-through.js';
import { createShell } from './ship/shell.js';
import { createStorm } from './ship/storm.js';
import { createTrails } from './ship/trails.js';
import { createVapour } from './ship/vapour.js';

const CRITICAL = 0.35; // of the shield, below which the hull smokes
const WATER_EFFECT = 4; // metres above the sea
const FLAME = [0.03, 1.5, 3.8];
const BOOST_FLAME = [0.15, 1.6, 4.8];
const NAV = [[0.05, 3.2, 0.5], [4, 0.04, 0.06]]; // right green, left red
const SIDES = [1, -1];
/** Where static gathers on the hull, in the space of the model. */
const CORNERS = [[0.2, 0.05, -3.6], [-0.2, 0.05, -3.6], [1.3, 0.5, 0.2], [-1.3, 0.5, 0.2], [3.2, 0.2, 0.2], [-3.2, 0.2, 0.2], [0.8, 0.5, 2], [-0.8, 0.5, 2], [0, 0.6, 0.4], [0, 0.45, -1.4]];
const PETALS = [[0.95, 0.5, 0.6], [1, 0.86, 0.72], [0.62, 0.5, 0.95]];

/** Under-damped spring: a little lag, a little overshoot. */
function createSpring(stiffness, damping) {
  return {
    value: 0,
    velocity: 0,
    update(target, dt) {
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        this.velocity += ((target - this.value) * stiffness - this.velocity * damping) * h;
        this.value += this.velocity * h;
      }
      return this.value;
    },
  };
}

/** @yields wherever the start-up may interrupt it */
export function* createShip(scene) {
  const { particles, beams } = sharedPools(scene);
  const { root, anchors, wings, setPose, setLook } = yield* buildModel();
  yield;
  const ship = new THREE.Group();
  ship.add(root);
  scene.add(ship);
  const shell = createShell(ship);
  const trails = createTrails(scene);
  const clock = createClock();
  const sea = createSea();
  const pollen = createPollen();
  const storm = createStorm();
  const vapour = createVapour(ship);
  let surface = surfaceOf();

  const bank = createSpring(150, 15);
  const pitch = createSpring(190, 19);
  const yaw = createSpring(170, 18);
  const sweep = createSpring(90, 13);
  const flex = createSpring(210, 11);
  const stance = { fold: 0, lift: 0, flaps: [0, 0], nozzle: 0 };
  const look = { reveal: 1, shimmer: 0, flash: 0, power: 1, wet: 0, below: sea.now.below, pollen: 0, rain: 0, storm: { value: 0, x: 0, y: 1, z: 0 } };
  const offset = new THREE.Vector3();
  const tips = [new THREE.Vector3(), new THREE.Vector3()];
  const strengths = [0, 0];
  const point = new THREE.Vector3();
  const back = new THREE.Vector3();
  const corner = new THREE.Vector3();

  let throttle = 1;
  let boost = 0;
  let brake = 0;
  let flash = 0;
  let muzzle = 0;
  let muzzleTwin = false;
  let chargeKick = 0;
  let roll = 0;
  let downFor = Infinity; // seconds since a craft was lost
  let overFor = 0;
  let fallFrom = 0;
  let clearFor = 0;
  let spray = 0;
  let fume = 0;
  let drip = 0;
  let glimmer = 0;
  let whirl = 0;
  let player = null;

  /** World position of an anchor, on the right or mirrored to the left. */
  const locate = ([x, y, z], side = 1) => root.localToWorld(point.set(x * side, y, z));

  function drawEngines(time, scale) {
    const flicker = 0.92 + 0.08 * Math.sin(time * 71) * Math.sin(time * 43);
    const length = (0.9 + throttle * 0.9 + boost * 3.4 - brake * 0.9) * flicker;
    const width = 0.27 + boost * 0.18 - brake * 0.08;
    const colour = boost > 0.5 ? BOOST_FLAME : FLAME;
    for (const side of SIDES) {
      const { x, y, z } = locate(anchors.engine, side);
      beams.add(BEAM.FLAME, x, y, z, width, x + back.x * length, y + back.y * length, z + back.z * length, width * 0.12, colour, scale * (0.9 + boost * 0.35), side * 0.37);
      beams.glow(x, y, z + 0.05, 0.6 + boost * 0.6, colour, scale * (0.14 + boost * 0.3) * flicker);
    }
  }

  function drawNavigationLights(time, scale, size) {
    // Double strobe once a second over a steady lamp.
    const beat = time % 1.1;
    const strobe = beat < 0.05 || (beat > 0.14 && beat < 0.19) ? 1.1 : 0;
    for (let i = 0; i < 2; i++) {
      const { x, y, z } = tips[i];
      beams.glow(x, y, z, 0.11 * size, NAV[i], 0.42 * scale);
      beams.glow(x, y, z, 0.26 * size, NAV[i], strobe * 0.7 * scale);
    }
  }

  function drawCharge({ charge }, speed, dt, time) {
    if (charge <= 0) return;
    const pulse = charge === 1 ? 1 + 0.16 * Math.sin(time * 34) : 1;
    const { x, y, z } = locate(anchors.nose);
    const r = (0.25 + charge * 0.85) * pulse;
    beams.add(BEAM.CHARGE, x, y, z, r, x, y, z, r, COLOR.charge, 0.35 + charge * 0.75);
    beams.glow(x, y, z, 0.7 + charge * 1.6 * pulse, COLOR.charge, 0.18 + charge * 0.4);
    // Sparks are drawn into the fork while it charges.
    if (charge === 1 || Math.random() > dt * 60) return;
    const a = random(0, Math.PI * 2);
    const reach = random(1.2, 2.2);
    const dx = Math.cos(a) * reach;
    const dy = Math.sin(a) * reach;
    particles.spawn(LOOK.arc, x + dx, y + dy, z, -dx * 5, -dy * 5, -speed, 1, 0.8, COLOR.charge);
  }

  function drawMuzzleFlash() {
    if (muzzle <= 0) return;
    const k = muzzle * (prefersReducedMotion() ? 0.4 : 1);
    const colour = muzzleTwin ? COLOR.laserTwin : COLOR.laser;
    for (const side of SIDES) {
      const { x, y, z } = locate(muzzleTwin ? anchors.twinMuzzle : anchors.muzzle, side);
      const reach = 2.4 * k;
      beams.add(BEAM.BOLT, x, y, z, 0.5 * k, x - back.x * reach, y - back.y * reach, z - back.z * reach, 0.12, colour, k);
      beams.glow(x, y, z, 1.1 * k, colour, k * 0.8);
    }
  }

  /** Mist and droplets when skimming the water; the ocean itself draws the wake. */
  function emitWater(speed, dt) {
    const { x, y, z } = ship.position;
    const near = clamp((WATER_EFFECT - y) / (WATER_EFFECT - 1.6), 0, 1);
    if (near === 0) return;
    spray += dt * (24 + near * 50 + boost * 30);
    for (; spray > 1; spray -= 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = z + random(0, 2.4);
      const out = random(2.5, 6.5) * side;
      particles.spawn(surface.spray, x + side * random(0.5, 1.4), 0.15, from, out, random(2, 4.5) * (0.5 + near), -speed * 0.5, 0.26 + near * 0.24);
      for (let i = 0; i < 2; i++) particles.spawn(surface.droplet, x + side * random(0.5, 1.8), 0.15, from, out * random(1, 2), random(2, 8) * (0.5 + near), -speed * random(0.3, 0.7), 0.6 + near * 0.7);
    }
  }

  /** Glowing shallows: a wake of light and higher fans of spray at speed. */
  function stirLight(speed, dt) {
    const { x, y, z } = ship.position;
    const near = clamp((6 - y) / 4, 0, 1) * sea.now.alive;
    if (near === 0) return;
    glimmer += dt * near * (90 + boost * 70);
    for (; glimmer > 1; glimmer -= 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = z + random(-2, 3);
      particles.spawn(LOOK.plankton, x + side * random(0.2, 2), random(0.2, 0.5), from, side * random(1, 5), 0, -speed * random(0.5, 0.75), random(0.6, 1.7) * (0.5 + near * 0.6), 0.6);
      if (y > 3.4 || Math.random() > 0.35 + boost * 0.4) continue;
      particles.spawn(LOOK.jet, x + side * random(1, 2), 0.2, from, side * random(5, 9), random(4, 8) * (0.7 + boost * 0.5), -speed * 0.55, 0.42, 0.5);
    }
  }

  /** Low over the valley the slipstream picks up petals and pollen; a roll shakes the pollen off the hull. */
  function stirPetals(speed, dt) {
    if (!surface.petals) return;
    const { x, y, z } = ship.position;
    const near = clamp((8 - y) / 6, 0, 1);
    whirl += dt * near * (26 + boost * 34);
    for (; whirl > 1; whirl -= 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = z + random(-1, 4);
      const lift = random(3, 8) * (0.5 + near * 0.6);
      particles.spawn(LOOK.petal, x + side * random(0.3, 3), random(0.3, 1.2), from, side * random(1, 6), lift, -speed * random(0.6, 0.85), random(0.7, 1.4), 1, PETALS[Math.floor(Math.random() * PETALS.length)]);
      if (Math.random() < 0.6) particles.spawn(LOOK.pollen, x + side * random(0.3, 3), random(0.3, 1.5), from, side * random(1, 5), lift * 0.7, -speed * random(0.5, 0.8), random(0.6, 1.4), 0.7);
    }
    const { shaken } = pollen.now;
    if (Math.random() < shaken * dt * 220) {
      for (let i = 0; i < 3; i++) {
        const a = random(0, Math.PI * 2);
        const reach = random(0.6, 2.2);
        particles.spawn(LOOK.pollen, x + Math.cos(a) * reach, y + Math.sin(a) * reach * 0.6, z + random(-1.5, 1.5), Math.cos(a) * 9, Math.sin(a) * 9, -speed * 0.9, random(0.8, 1.7), 0.9);
      }
    }
  }

  /** Water that falls on the craft, and drops that leave its wings and tail. */
  function shedWater(speed, dt) {
    const { raining } = sea.now;
    const { wet } = look;
    if (wet < 0.05) return;
    drip += dt * (raining ? 90 : wet * 26);
    for (; drip > 1; drip -= 1) {
      if (raining && Math.random() < 0.6) {
        const { x, y, z } = ship.position;
        particles.spawn(LOOK.pour, x + random(-7, 7), y + random(3, 7), z - random(0, 14), 0, random(-9, -4), -speed * 0.75, 0.7, 0.8);
        continue;
      }
      const { x, y, z } = tips[Math.random() < 0.5 ? 0 : 1];
      const k = Math.random();
      const { position } = ship;
      particles.spawn(LOOK.droplet, position.x + (x - position.x) * k, position.y + (y - position.y) * k, z + random(0, 1.4), random(-1, 1), random(-1, 1), -speed * 0.72, 1.1);
    }
  }

  /** Sparks that creep over the hull, from one corner of it to another. */
  function crackle(amount, time) {
    if (amount < 0.03) return;
    const now = beat(time);
    for (let i = 0; i < 1 + amount * 4; i++) {
      const from = CORNERS[Math.floor((jitter(now + i * 3) * 0.5 + 0.5) * CORNERS.length)];
      const to = CORNERS[Math.floor((jitter(now + i * 7 + 1) * 0.5 + 0.5) * CORNERS.length)];
      if (from === to) continue;
      const { x, y, z } = root.localToWorld(corner.fromArray(from));
      root.localToWorld(corner.fromArray(to));
      drawArc(beams, x, y, z, corner.x, corner.y, corner.z, now + i * 29, 0.035, 0.35 + amount * 0.65);
    }
    for (const tip of tips) beams.glow(tip.x, tip.y, tip.z, 0.5, COLOR.volt, amount * 0.5);
  }

  function emitFumes(rate, speed, size, dt) {
    fume += dt * rate;
    const { x, y, z } = locate(anchors.fumes);
    for (; fume > 1; fume -= 1) {
      particles.spawn(LOOK.damage, x + random(-0.15, 0.15), y, z, random(-1, 1), random(0, 1.4), -speed * 0.66, size, size > 1 ? 1.3 : 0.8);
      if (Math.random() < 0.3) particles.spawn(LOOK.arc, x, y, z, random(-7, 7), random(1, 9), -speed + random(0, 10), 1.2, 1.2, COLOR.fire);
    }
  }

  function splashDown(x, z) {
    particles.spawn(surface.wave, x, 0.12, z, 0, 0, 0, 9, 1.6);
    for (let i = 0; i < 26; i++) {
      particles.spawn(surface.spray, x, 0.2, z, random(-7, 7), random(9, 24), random(-7, 7), 1.6, 1.8);
      particles.spawn(surface.droplet, x, 0.2, z, random(-12, 12), random(10, 26), random(-12, 12), 2, 2);
    }
    for (let i = 0; i < 10; i++) particles.spawn(LOOK.damage, x, 0.4, z, random(-5, 5), random(2, 8), random(-5, 5), 2.4, 2);
  }

  function pose(state, dt, time) {
    const p = state.player;
    // Hover: a slow drift that never quite repeats, calmer at speed.
    const drift = (state.status === 'title' ? 1.4 : 1) * (1 - boost * 0.6) * (prefersReducedMotion() ? 0.4 : 1);
    const hoverY = (Math.sin(time * 1.7) * 0.1 + Math.sin(time * 2.9 + 1) * 0.04) * drift;
    const hoverRoll = (Math.sin(time * 1.15) * 0.035 + Math.sin(time * 2.3) * 0.014) * drift;

    if (p.rollT > 0) {
      const t = 1 - p.rollT / PLAYER.rollTime;
      roll = p.rollDir * (1 - (1 - t) ** 1.5) * Math.PI * 4;
    } else if (roll !== 0) {
      // Complete the last turn with a touch of momentum.
      bank.velocity -= Math.sign(roll) * 3.4;
      roll = 0;
    }
    // On the title it banks towards the camera, which then sees its face
    // while the coast ahead, in the better light, stays in the background.
    const posing = state.status === 'title';
    const yawNow = yaw.update(posing ? 1.1 : p.yaw * 0.85, dt);
    const pitchNow = pitch.update(posing ? 0.05 : p.pitch * 0.9 + p.vy * 0.007, dt);
    const bankNow = bank.update(posing ? -0.3 : -p.yaw * 1.75 - p.vx * 0.006, dt);
    ship.position.set(p.x, p.y + hoverY, p.z);
    ship.rotation.set(pitchNow - boost * 0.03 + brake * 0.12, -yawNow, bankNow + hoverRoll - roll, 'YXZ');

    if (state.status === 'clear') {
      ship.position.add(victoryOffset(clearFor, offset));
      const go = clearFor - VICTORY.peel;
      ship.rotation.x += clamp((go - 0.35) * 0.8, 0, 0.75);
      ship.rotation.z -= smoothstep(0.1, 1.3, go) * Math.PI * 2 + smoothstep(1.2, 2, go) * 0.5;
    } else if (state.status === 'over') {
      ship.position.add(fallOffset(overFor, fallFrom, offset));
      ship.rotation.x -= Math.min(0.8, overFor * 0.7);
      ship.rotation.z -= overFor * overFor * 4.5;
    } else if (downFor < RELAUNCH.arrive) ship.position.add(relaunchOffset(downFor, offset));

    // Wings: swept forward to cruise, folded back to boost, opened to brake.
    stance.fold = sweep.update(boost * -1.12 + brake * 0.16, dt);
    const lift = flex.update(clamp(p.vy * 0.012 + Math.abs(p.yaw) * 0.12, -0.2, 0.25), dt) + Math.sin(time * 9) * 0.006;
    stance.lift = lift * 0.8 + brake * 0.12 - boost * 0.06;
    // Ailerons oppose each other in a turn; both drop to brake.
    for (let i = 0; i < 2; i++) stance.flaps[i] = clamp(p.yaw * SIDES[i] * 1.5 - p.pitch * 1.1 + brake * 0.75, -0.8, 0.9);
    stance.nozzle = clamp(0.15 + boost - brake * 0.4, 0, 1);
    setPose(stance);
  }

  function updateTrails(state, dt, broken) {
    const p = state.player;
    const turning = smoothstep(0.24, 0.42, Math.abs(p.yaw)) + smoothstep(0.24, 0.34, Math.abs(p.pitch)) * 0.8;
    // Humid air condenses at the wing tips all the time.
    const vapours = state.status === 'title' ? 0 : clamp(turning + boost + (p.rollT > 0 ? 0.9 : 0) + storm.now.humid * 0.55, 0, 1);
    strengths[0] = strengths[1] = broken ? 0 : damp(strengths[0], vapours, 14, dt);
    if (broken) trails.reset(tips);
    trails.update(dt, tips, strengths);
  }

  return {
    object: ship,
    update(state, frameTime, time) {
      const dt = clock(frameTime, time);
      const p = state.player;
      const playing = state.status === 'playing';
      const falling = state.status === 'over';
      clearFor = state.status === 'clear' ? clearFor + dt : 0;
      downFor += dt;
      const splash = fallTime(fallFrom);
      if (falling && overFor < splash && overFor + dt >= splash) {
        fallOffset(splash, fallFrom, offset);
        splashDown(p.x + offset.x, p.z + offset.z);
      }
      overFor = falling ? overFor + dt : 0;

      const thrusting = playing ? p.boosting : clearFor > VICTORY.peel + 0.3;
      boost = damp(boost, thrusting ? 1 : 0, thrusting ? 9 : 5, dt);
      brake = damp(brake, playing && p.braking ? 1 : 0, 8, dt);
      throttle = damp(throttle, state.status === 'title' ? 0.7 : state.speed / PLAYER.cruise, 4, dt);
      flash = Math.max(0, flash - dt * 5);
      muzzle = Math.max(0, muzzle - dt * 14);
      chargeKick = damp(chargeKick, 0, 9, dt);

      player = p;
      sea.update(dt, p, time);
      pollen.update(dt, p);
      storm.update(dt, p);
      pose(state, dt, time);
      lookThroughTo(ship.position, playing || falling ? 1 : 0);
      root.position.z = chargeKick;

      const arriving = playing && downFor < RELAUNCH.arrive;
      ship.visible = !(arriving && downFor < RELAUNCH.hidden) && !(falling && overFor > splash) && clearFor < VICTORY.gone;
      look.reveal = arriving ? smoothstep(RELAUNCH.hidden, RELAUNCH.arrive - 0.1, downFor) : 1;
      // The shimmer fades out over the last moments, so its end is no surprise.
      look.shimmer = playing ? smoothstep(0, 0.5, p.invulnerable) : 0;
      look.flash = flash * (prefersReducedMotion() ? 0.4 : 1);
      look.power = 0.85 + boost * 0.7 - brake * 0.35;
      look.wet = Math.max(sea.now.wet, storm.now.wet);
      look.rain = storm.now.rain;
      look.storm.value = skyLight.value * 0.8;
      look.storm.x = skyLight.x - p.x;
      look.storm.y = skyLight.y - p.y;
      look.storm.z = skyLight.z - p.z;
      look.pollen = pollen.now.dusted;
      setLook(look, time, ship.position.z);

      const spinning = p.rollT > 0 ? Math.min(1, p.rollT / 0.14, (PLAYER.rollTime - p.rollT) / 0.05 + 0.25) : 0;
      shell.update(dt, spinning, p.rollDir);

      vapour.update(dt, storm.now.humid, boost, skyLight.value, time);

      ship.updateMatrixWorld(true);
      SIDES.forEach((side, i) => {
        const [x, y, z] = anchors.wingTipTail;
        wings[i].localToWorld(tips[i].set(x * side, y, z));
      });
      updateTrails(state, dt, !ship.visible || arriving);
      if (!ship.visible) return;

      back.set(0, 0, 1).transformDirection(root.matrixWorld);
      const scale = falling ? 0.25 : 1;
      drawEngines(time, scale);
      drawNavigationLights(time, scale, state.status === 'title' ? 0.55 : 1);
      if (playing) {
        crackle(storm.now.static, time);
        drawCharge(p, state.speed, dt, time);
        drawMuzzleFlash();
      }
      if (dt === 0 || state.status === 'title') return;
      emitWater(state.speed, dt);
      stirLight(state.speed, dt);
      stirPetals(state.speed, dt);
      shedWater(state.speed, dt);
      const share = p.shield / PLAYER.maxShield;
      if (falling) emitFumes(90, 14, 1.6, dt);
      else if (playing && share < CRITICAL) emitFumes(16 + (CRITICAL - share) * 60, state.speed, 0.62, dt);
    },
    onEvent(event) {
      sea.onEvent(event, player ?? ship.position);
      pollen.onEvent(event, player ?? ship.position);
      storm.onEvent(event, player ?? ship.position);
      if (event.type === 'start') surface = surfaceOf(event.stage);
      if (event.type === 'laser') {
        muzzle = 1;
        muzzleTwin = event.level > 1;
      } else if (event.type === 'chargeShot') {
        muzzle = 1.6;
        muzzleTwin = false;
        chargeKick = 0.55;
        pitch.velocity += 0.9;
      } else if (event.type === 'playerHit') {
        flash = 1;
        shell.flare(0.8);
        bank.velocity += random(5, 8) * (Math.random() < 0.5 ? -1 : 1);
        pitch.velocity += random(-2, 2);
      } else if (event.type === 'deflect') shell.flare(1);
      else if (event.type === 'boost') {
        flex.velocity -= 1.5;
        for (const side of SIDES) {
          const { x, y, z } = locate(anchors.engine, side);
          particles.spawn(LOOK.shock, x, y, z, 0, 0, -46, 1.5, 0.7, COLOR.plasma);
        }
      } else if (event.type === 'playerDown') {
        downFor = 0;
        fallFrom = event.y;
      } else if (event.type === 'start') downFor = Infinity;
    },
  };
}
