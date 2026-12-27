/**
 * Chase camera. It rides above the ship, so that the aim point always shows
 * over the craft, leans into turns, looks where the guns point and shakes with
 * "trauma" that builds up on impacts and drains away.
 */
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { clamp, damp, lerp } from '../core/math.js';
import { createClock, prefersReducedMotion, smoothstep } from './effects/timing.js';
import { frame, frameTitle, holdMarkers, placeMarkers, tallness } from './ship/framing.js';
import { LARGE, createMoments } from './ship/moments.js';
import { RELAUNCH, VICTORY, fallOffset, fallTime, victoryOffset } from './ship/flourish.js';

const BOSS_BEAT = 2.8;
/** Room between the lens and anything solid, metres. */
const CLEARANCE = 1.3;
/** How fast the lens glides around things, 1/s, and how far that trails behind, s. */
const GLIDE = 12;
const LEAD = 1.7 / GLIDE;

/** Smooth noise in -1..1, a different lane per `seed`. */
const wobble = (t, seed) =>
  (Math.sin(t + seed * 12.9) + Math.sin(t * 2.17 + seed * 78.2) * 0.6 + Math.sin(t * 3.73 + seed * 37.7) * 0.35) / 1.95;

export function createCameraRig(camera) {
  const clock = createClock();
  // The chase view, smoothed; `from` and `look` add this frame's staging.
  const eye = new THREE.Vector3(0, 11, 12);
  const target = new THREE.Vector3(0, 7, -40);
  const from = new THREE.Vector3();
  const look = new THREE.Vector3();
  const staging = { from, look };
  const offset = new THREE.Vector3();
  // Around solid things: where to, how far already and how fast.
  const detour = new THREE.Vector2();
  const swerve = new THREE.Vector2();
  const swerving = new THREE.Vector2();
  const passed = new Map(); // by obstacle: the side on which the craft went by
  let flank = 1;
  let cut = true; // jump to the next view instead of gliding
  let status = 'title';
  let since = 0; // seconds in the current status
  let trauma = 0;
  let recoil = 0;
  const throttle = new THREE.Vector2(); // boost and brake, half way smoothed
  let boost = 0;
  let brake = 0;
  let room = 1; // 0..1 to come closer and to zoom in
  let lean = 0;
  let dive = 0;
  const moments = createMoments();
  // A gust pushes the lens aside, eased twice so that it glides.
  const gust = { x: 0, y: 0, left: 0 };
  const push = new THREE.Vector2();
  const sway = new THREE.Vector2();
  let bossFor = Infinity;
  let usualFov = 60; // of the chase view, without staging
  const usual = []; // where the aim markers show in it
  let staged = false;
  let bossId = null;
  let bossSide = 0;
  let downFor = Infinity;
  let player = eye; // the craft, once there is one
  let fallFrom = 7;

  /**
   * Where the lens has to move, in x and y, to pass solid boxes on the same
   * side as the craft, with the craft in sight all the way. It starts when the
   * craft comes near one and ends when the lens is past it.
   */
  function wayAround(obstacles, p, at) {
    detour.set(0, 0);
    for (const o of obstacles) {
      if (o.z - o.hd > at.z + 0.5) { // behind the lens
        passed.delete(o.id);
        continue;
      }
      const ahead = p.z - o.z - o.hd; // of the craft
      const near = 1 - smoothstep(8, 42, ahead);
      if (near <= 0) continue;
      const bar = o.hw > o.hh;
      const [x, y] = [at.x + detour.x, at.y + detour.y];
      // Only as far as the lens is level with it along the other axis.
      const level = bar
        ? smoothstep(0, CLEARANCE, o.hw + CLEARANCE - Math.abs(x - o.x))
        : smoothstep(0, CLEARANCE, o.hh + CLEARANCE - Math.abs(y - o.y));
      const half = bar ? o.hh : o.hw;
      let craft = (bar ? p.y - o.y : p.x - o.x) / (half + 0.8);
      // It counts where the craft went by, not where it turned afterwards.
      if (ahead < 0) {
        if (!passed.has(o.id)) passed.set(o.id, craft);
        craft = passed.get(o.id);
      }
      // Undecided while the craft heads straight for it, but not once it is there.
      const sure = Math.max(Math.min(1, Math.abs(craft)), 1 - smoothstep(-3, 2, ahead));
      const side = craft < 0 ? -1 : 1;
      const edge = side * (half + CLEARANCE);
      // The glide lags behind, so go by where the lens is about to be.
      const lens = bar ? y - o.y + p.vy * LEAD : x - o.x + p.vx * LEAD;
      const push = side * Math.max(0, side * (edge - lens)) * near * level * sure;
      if (bar) detour.y += push;
      else detour.x += push;
    }
    // Under a bar the craft would hide the aim point: look past its side.
    if (Math.abs(swerve.y) < 0.2) flank = at.x > p.x ? 1 : -1;
    detour.x += flank * Math.min(3, Math.max(0, -detour.y));
    detour.y = Math.max(detour.y, 0.8 - at.y);
  }

  /** Glides towards `detour` without a jolt: a critically damped spring, exact for any `dt`. */
  function steerClear(dt, now) {
    if (now) {
      swerve.copy(detour);
      swerving.set(0, 0);
      return;
    }
    const fade = Math.exp(-GLIDE * dt);
    for (const axis of ['x', 'y']) {
      const off = swerve[axis] - detour[axis];
      const pull = (swerving[axis] + GLIDE * off) * dt;
      swerving[axis] = (swerving[axis] - GLIDE * pull) * fade;
      swerve[axis] = detour[axis] + (off + pull) * fade;
    }
  }

  function chase(state, dt, calm) {
    const p = state.player;
    const tall = tallness(camera.aspect);
    const quick = cut ? 1000 : 1;
    // In two stages, so that the lens eases into motion.
    throttle.x = damp(throttle.x, p.boosting && !calm ? 1 : 0, 14 * quick, dt);
    throttle.y = damp(throttle.y, p.braking && !calm ? 1 : 0, 14 * quick, dt);
    boost = damp(boost, throttle.x, 7 * quick, dt);
    brake = damp(brake, throttle.y, 7 * quick, dt);
    // With the aim held high there is no room to come closer or zoom in, and
    // less with the aim held to a side: craft and markers both have to fit.
    const level = (1 - clamp(p.pitch / PLAYER.aimPitch, 0, 1)) * (1 - 0.5 * clamp(Math.abs(p.yaw) / PLAYER.aimYaw, 0, 1));
    room = damp(room, level, 8 * quick, dt);
    const distance = lerp(9.8, 13, tall) + boost * 1.5 - brake * 1.4 * room;
    // Diving would swing the aim point down behind the ship: look over its back.
    dive = damp(dive, clamp(-p.pitch, 0, 0.4), 7 * quick, dt);
    const height = lerp(3.5, 4.6, tall) - p.y * 0.035 + dive * 8;
    eye.x = damp(eye.x, p.x * lerp(0.84, 0.93, tall), lerp(8, 11, tall) * quick, dt);
    eye.y = damp(eye.y, p.y * 0.965 + height, 8 * quick, dt);
    eye.z = p.z + distance;

    // The lens turns part of the way towards the aim point 45 m out.
    const turn = lerp(0.42, 0.72, tall);
    target.x = damp(target.x, lerp(eye.x, p.x, 0.6) + Math.sin(p.yaw) * 45 * turn, 7 * quick, dt);
    target.y = damp(target.y, p.y - 1 + Math.sin(p.pitch) * 45 * (p.pitch < 0 ? 0.62 : 0.4), 7 * quick, dt);
    target.z = p.z - 45;
    lean = damp(lean, -p.yaw * 0.2 - p.vx * 0.0012, 6 * quick, dt);
    from.copy(eye);
    look.copy(target);
    let fov = lerp(60, 74, tall) + boost * 13 - brake * 7 * room;

    usualFov = damp(usualFov, fov, 5 * quick, dt);

    // A boss arrives: drop low and gaze up at it for a moment, ship in frame.
    bossFor += dt;
    const foe = bossFor < BOSS_BEAT && !calm && state.enemies.find((e) => e.id === bossId);
    // The zoom takes longer to settle: let go of the markers only after that.
    staged = bossFor < BOSS_BEAT + 1.5 && !calm;
    if (foe) {
      // Chosen once: crossing over in front of the boss must not flip the view.
      bossSide ||= foe.x > p.x ? -1 : 1;
      const k = smoothstep(0, 0.7, bossFor) * (1 - smoothstep(BOSS_BEAT - 1.1, BOSS_BEAT, bossFor)) * (1 - moments.entrance());
      // There is no room to step aside or zoom in on an upright phone either.
      from.x += bossSide * 2.6 * k * (1 - tall);
      from.y += (Math.max(1.4, p.y + 0.7) - from.y) * k * 0.55;
      from.z += 2.4 * k;
      look.lerp(offset.set(foe.x, foe.y + 1, foe.z), k * 0.5);
      fov -= 9 * k * (1 - tall) * room;
    }
    if (!calm) {
      fov += moments.apply(state, dt, staging, tall, room);
      staged ||= moments.active();
      gust.left -= dt;
      for (const axis of ['x', 'y']) {
        push[axis] = damp(push[axis], gust.left > 0 ? gust[axis] : 0, 5, dt);
        sway[axis] = damp(sway[axis], push[axis], 4, dt);
      }
      if (sway.lengthSq() > 1e-5) {
        const wide = 1 - tall * 0.6; // little room on an upright phone
        from.x += sway.x * 1.3 * wide;
        from.y += sway.y * 0.8;
        look.x += sway.x * 0.5 * wide;
        lean -= sway.x * 0.3 * dt; // it recovers by itself
        staged = true;
      }
    }
    // While the next craft arrives, hang back a little.
    downFor += dt;
    if (downFor < RELAUNCH.arrive) from.z += 3 * Math.sin((downFor / RELAUNCH.arrive) * Math.PI) ** 2;
    wayAround(state.obstacles, p, from);
    steerClear(dt, cut);
    from.x += swerve.x;
    from.y += swerve.y;
    if (staged) {
      const { fov: now } = camera;
      camera.fov = usualFov;
      camera.position.set(eye.x + swerve.x, eye.y + swerve.y, eye.z);
      camera.lookAt(target);
      frame(camera, p);
      placeMarkers(camera, p, usual);
      camera.fov = now;
    }
    return fov;
  }

  /**
   * Title: a slow swing around the craft, which turns its front quarter to
   * the lens, with the coast behind it. `frameTitle` places it clear of
   * the menu and the logo.
   */
  function present({ player: p }, time, calm) {
    const swing = calm ? 2 : 2.1 - Math.cos(time * 0.13) * 0.25;
    const radius = lerp(9.4, 19.5, tallness(camera.aspect)) + Math.sin(time * 0.23) * 0.5;
    const rise = 1.7 + Math.sin(time * 0.19 + 1) * 0.8;
    from.set(p.x + Math.sin(swing) * radius, p.y + rise, p.z - Math.cos(swing) * radius);
    look.set(p.x, p.y, p.z);
    cut = true;
    lean = 0;
    return 46;
  }

  /** Clear: move alongside, watch the craft leave, rest on the horizon. */
  function salute(state, dt) {
    const p = state.player;
    chase(state, dt, true);
    const k = smoothstep(VICTORY.peel - 0.9, VICTORY.peel + 0.9, since);
    const rest = smoothstep(VICTORY.peel + 1.6, VICTORY.gone, since);
    from.lerp(offset.set(p.x - 6.5, p.y + 0.6, p.z + 7), k);
    victoryOffset(since, offset);
    offset.set(p.x + offset.x * (1 - rest), p.y + lerp(offset.y, 7, rest), p.z + Math.max(offset.z, -120));
    look.lerp(offset, k);
    return 60;
  }

  /** Over: stay behind and watch the craft go down. */
  function mourn({ player: p }) {
    fallOffset(Math.min(since, fallTime(fallFrom)), fallFrom, offset);
    const rise = Math.min(since, 6);
    from.set(p.x - rise * 0.7, p.y + 4 + rise * 0.5, p.z + 12);
    look.set(p.x + offset.x * 0.8, Math.max(2, p.y + offset.y * 0.7), p.z + offset.z - 6);
    const k = smoothstep(0, 1, since);
    from.lerpVectors(eye, from, k);
    look.lerpVectors(target, look, k);
    return 60;
  }

  function stage(state, dt, time, calm) {
    if (status === 'title') return present(state, time, calm);
    if (status === 'clear') return salute(state, dt);
    if (status === 'over') return mourn(state);
    return chase(state, dt, calm);
  }

  return {
    update(state, frameTime, time) {
      const dt = clock(frameTime, time);
      const calm = prefersReducedMotion();
      player = state.player;
      if (state.status !== status) {
        status = state.status;
        since = 0;
        // The last look at the craft starts from the view of the moment.
        if (status === 'over') {
          eye.copy(from);
          target.copy(look);
        }
      }
      since += dt;
      const jump = cut;
      staged = false;
      const fov = stage(state, dt, time, calm);
      camera.fov = jump ? fov : damp(camera.fov, fov, 5, dt);
      if (status !== 'title') cut = false;

      trauma = Math.max(0, trauma - dt * 1.3);
      recoil = damp(recoil, 0, 12, dt);
      const shake = trauma * trauma * (calm ? 0.12 : 1);
      const t = time * 24;
      camera.position.set(
        from.x + wobble(t, 1) * shake * 0.65,
        Math.max(0.7, from.y + wobble(t, 2) * shake * 0.55),
        from.z + (calm ? 0 : recoil),
      );
      camera.lookAt(look);
      if (status === 'playing') {
        frame(camera, state.player);
        if (staged) holdMarkers(camera, state.player, usual);
      } else if (status !== 'title') frame(camera, state.player, 1 - smoothstep(0, 1, since));
      else frameTitle(camera, state.player, window.innerWidth);
      camera.rotateZ(lean * (calm ? 0.4 : 1) + (staged ? moments.tilt(time) : 0) + wobble(t, 3) * shake * 0.055);
      camera.rotateX(wobble(t, 4) * shake * 0.022);
      camera.rotateY(wobble(t, 5) * shake * 0.022);
      camera.updateProjectionMatrix();
    },
    onEvent(event) {
      moments.onEvent(event, player);
      const hurt = (amount) => { trauma = Math.min(1, trauma + amount); };
      if (event.type === 'start') {
        cut = true;
        passed.clear();
        moments.clear();
        gust.left = 0;
        push.set(0, 0);
        sway.set(0, 0);
        trauma = 0;
        bossFor = downFor = Infinity;
      } else if (event.type === 'boss') {
        bossFor = 0;
        bossId = event.id;
        bossSide = 0;
        hurt(0.35);
      } else if (event.type === 'playerHit') hurt(0.55);
      else if (event.type === 'playerDown') {
        fallFrom = event.y;
        downFor = 0;
        hurt(0.9);
      } else if (event.type === 'bomb') hurt(0.8);
      else if (event.type === 'enemyDown') hurt(event.radius >= 5 ? 1 : event.radius * 0.07);
      else if (event.type === 'breach' || event.type === 'dive') hurt(event.radius >= LARGE ? 0.45 : 0);
      else if (event.type === 'gust') {
        gust.x = clamp(event.x, -1, 1);
        gust.y = clamp(event.y ?? 0, -1, 1);
        gust.left = event.seconds ?? 1.2;
      } else if (event.type === 'strike') hurt(0.5 * clamp(1.2 - Math.hypot(event.x - player.x, event.z - player.z) / 60, 0, 1));
      else if (event.type === 'chargeBlast') hurt(0.18);
      else if (event.type === 'deflect') hurt(0.1);
      else if (event.type === 'laser') recoil = Math.min(0.12, recoil + 0.05);
      else if (event.type === 'chargeShot') recoil = 0.55;
    },
  };
}
