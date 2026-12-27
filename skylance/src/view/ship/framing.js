/** Turns the camera so that the craft sits where it should in the picture. */
import * as THREE from 'three';
import { MARKERS } from '../../config.js';
import { clamp, lerp } from '../../core/math.js';
import { aimDirection } from '../../sim/game.js';

/** Wing tip from the middle of the craft, with a little air, metres. */
export const HALF_SPAN = 3.3;
/** The same downwards: a banked craft hangs almost, but not quite, a full wing below its middle. */
export const HALF_DROP = HALF_SPAN * 0.95;
/** On a very narrow picture the craft may still leave its middle by this much, metres. */
const LEAST_PLAY = 0.6;

/** Title: where the craft's middle goes, in half pictures from the centre (right and up are positive). */
const TITLE = { wide: [0.17, -0.1], tall: [0, 0.12] };
/** Title: from the craft's middle to its tail on a wide screen, with air, in half pictures. */
const TITLE_TAIL = 0.4;
/** Right edge of the title menu on small landscape windows, where its column stops shrinking, CSS pixels. */
const MENU_EDGE = 272;

const local = new THREE.Vector3();
const marker = new THREE.Vector3();
const shown = [];

/** 0 for wide screens, 1 for upright phones. */
export const tallness = (aspect) => clamp((1.25 - aspect) / 0.75, 0, 1);

/** Puts `point` in camera space into `local`. @returns {number} its depth */
function locate(camera, point) {
  camera.updateMatrixWorld();
  camera.worldToLocal(local.copy(point));
  return -local.z;
}

const halfHeight = (camera) => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

/**
 * Turns the camera until the point found by `locate` shows at x and y, given
 * as tangents: offsets per metre of depth. Exact near the middle of the
 * picture, a close approximation towards the corners.
 */
function turnTo(camera, x, y) {
  const depth = -local.z;
  camera.rotateY(Math.atan(x) - Math.atan(local.x / depth));
  camera.rotateX(Math.atan(local.y / depth) - Math.atan(y));
}

/** @param {THREE.Vector3} point that shall show at tangents x and y */
export function aim(camera, point, x, y) {
  if (locate(camera, point) > 1) turnTo(camera, x, y);
}

/**
 * Flight: turns just enough to keep both wing tips in the picture, and not at
 * all if they are. `amount` below 1 does only a part of it, to let go smoothly.
 */
export function frame(camera, craft, amount = 1) {
  const depth = locate(camera, craft);
  if (depth < 1) return; // beside the lens, there is no way to frame it
  const height = depth * halfHeight(camera);
  const side = Math.max(LEAST_PLAY, height * camera.aspect - HALF_SPAN);
  const low = height - HALF_DROP;
  const { x, y } = local;
  turnTo(camera, lerp(x, clamp(x, -side, side), amount) / depth, lerp(y, Math.max(y, -low), amount) / depth);
}

/** Staging may always move a marker this far to the side, in half pictures. */
const SIDE_PLAY = 0.12;

/**
 * Where the aim markers show.
 * @param {number[]} out receives x, y of each in half pictures from the centre; x is NaN for one beside the lens
 */
export function placeMarkers(camera, player, out) {
  const { x, y, z } = aimDirection(player);
  const height = halfHeight(camera);
  MARKERS.forEach((range, i) => {
    const depth = locate(camera, marker.set(player.x + x * range, player.y + y * range, player.z + z * range));
    out[i * 2] = depth > 1 ? local.x / depth / height / camera.aspect : NaN;
    out[i * 2 + 1] = local.y / depth / height;
  });
  return out;
}

/**
 * Turns the camera until no aim marker shows higher or further out than in
 * `usual`, the places `placeMarkers` gave for the chase view. The read-outs are
 * laid out around that view.
 */
export function holdMarkers(camera, player, usual) {
  const height = halfHeight(camera);
  const width = height * camera.aspect;
  placeMarkers(camera, player, shown);
  let up = 0;
  let across = 0;
  for (let i = 0; i < shown.length; i += 2) {
    if (Number.isNaN(shown[i]) || Number.isNaN(usual[i])) continue;
    up = Math.max(up, Math.atan(shown[i + 1] * height) - Math.atan(usual[i + 1] * height));
    const side = Math.max(SIDE_PLAY, Math.abs(usual[i]));
    const out = Math.atan(shown[i] * width) - Math.atan(clamp(shown[i], -side, side) * width);
    if (Math.abs(out) > Math.abs(across)) across = out;
  }
  camera.rotateY(-across);
  camera.rotateX(up);
}

/**
 * Title: right of the menu and below the logo on a wide screen, above the menu
 * on a tall one.
 * @param {number} width of the window in CSS pixels
 */
export function frameTitle(camera, craft, width) {
  const tall = tallness(camera.aspect);
  const menu = (MENU_EDGE / width) * 2 - 1;
  const x = lerp(Math.max(TITLE.wide[0], menu + TITLE_TAIL), TITLE.tall[0], tall);
  const y = lerp(TITLE.wide[1], TITLE.tall[1], tall);
  const height = halfHeight(camera);
  aim(camera, craft, x * height * camera.aspect, y * height);
}
