/**
 * On-screen controls. One half of the screen is a floating stick, the other
 * holds the buttons. Every finger is tracked on its own, a finger may slide
 * from one button to the next, and a sideways flick or double tap rolls.
 */
import { clamp } from '../core/math.js';
import { ICONS } from './icons.js';

const STICK_RADIUS = 52; // px from the centre to full deflection
const FLICK = { time: 240, distance: 36 };
const DOUBLE_TAP = { time: 300, distance: 60 };

const BUTTONS = [
  ['fire', 'Fire', 'Fire, hold to charge'],
  ['boost', 'Boost', 'Boost'],
  ['brake', 'Brake', 'Brake'],
  ['bomb', 'Bomb', 'Smart bomb'],
  ['roll', 'Roll', 'Barrel roll'],
];

/** @param {{ settings: { touchSide: string }, onRoll: (dir: -1 | 1) => void, onPress: (action: string) => void }} options */
export function createTouch(root, { settings, onRoll, onPress }) {
  const layer = document.createElement('div');
  layer.id = 'touch';
  layer.innerHTML = `<div class="stick"><i></i></div><div class="pads">${BUTTONS.map(([action, label, title]) =>
    `<button type="button" tabindex="-1" class="pad pad-${action}" data-touch="${action}" aria-label="${title}">${ICONS[action]}<span>${label}</span></button>`).join('')}</div>`;
  root.append(layer);
  const stickElement = layer.querySelector('.stick');
  const knob = stickElement.firstElementChild;
  const pads = [...layer.querySelectorAll('.pad')];

  const fingers = new Map(); // pointerId -> { action } or { stick, startX, ... }
  const stick = { x: 0, y: 0 };
  let rects = [];
  let lastTap = { time: -1e9, x: 0, y: 0 };
  let rollDir = 1;

  const isHeld = (action) => {
    for (const finger of fingers.values()) if (finger.action === action) return true;
    return false;
  };
  const roll = (dir) => {
    rollDir = -dir; // a neutral roll button alternates
    onRoll(dir);
  };

  function hold(finger, action) {
    if (finger.action === action) return;
    finger.action = action;
    for (const pad of pads) pad.classList.toggle('held', isHeld(pad.dataset.touch));
    if (!action) return;
    onPress(action);
    if (action === 'roll') roll(Math.abs(stick.x) > 0.2 ? Math.sign(stick.x) : rollDir);
  }
  const padAt = (x, y) => rects.find((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)?.action;

  function moveStick(finger, x, y) {
    let dx = x - finger.originX;
    let dy = y - finger.originY;
    const length = Math.hypot(dx, dy);
    if (length > STICK_RADIUS) {
      // The base follows the thumb, so turning back answers at once.
      finger.originX += dx * (1 - STICK_RADIUS / length);
      finger.originY += dy * (1 - STICK_RADIUS / length);
      dx *= STICK_RADIUS / length;
      dy *= STICK_RADIUS / length;
    }
    const strength = Math.max(0, Math.hypot(dx, dy) / STICK_RADIUS - 0.08) / 0.92;
    const angle = Math.atan2(dy, dx);
    stick.x = clamp(Math.cos(angle) * strength, -1, 1);
    stick.y = clamp(-Math.sin(angle) * strength, -1, 1);
    stickElement.style.transform = `translate(${finger.originX}px, ${finger.originY}px)`;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function letGo(id) {
    const finger = fingers.get(id);
    fingers.delete(id);
    if (!finger) return undefined;
    if (finger.stick) {
      stick.x = stick.y = 0;
      stickElement.classList.remove('on');
    } else hold(finger, null);
    return finger;
  }

  return {
    stick,
    isHeld,
    down(event) {
      const { pointerId: id, clientX: x, clientY: y } = event;
      const finger = { startX: x, startY: y, startTime: event.timeStamp };
      fingers.set(id, finger);
      rects = pads.map((pad) => {
        const { left, right, top, bottom } = pad.getBoundingClientRect();
        return { action: pad.dataset.touch, left: left - 6, right: right + 6, top: top - 6, bottom: bottom + 6 };
      });
      const action = padAt(x, y);
      if (action) {
        hold(finger, action);
        return;
      }
      if (event.timeStamp - lastTap.time < DOUBLE_TAP.time && Math.hypot(x - lastTap.x, y - lastTap.y) < DOUBLE_TAP.distance) {
        lastTap.time = -1e9;
        roll(rollDir);
      }
      const half = root.clientWidth / 2;
      const steers = settings.touchSide === 'left' ? x < half : x >= half;
      if (!steers || [...fingers.values()].some((other) => other.stick)) return;
      Object.assign(finger, { stick: true, originX: x, originY: y });
      stickElement.classList.add('on');
      moveStick(finger, x, y);
    },
    move({ pointerId, clientX: x, clientY: y }) {
      const finger = fingers.get(pointerId);
      if (!finger) return;
      if (finger.stick) moveStick(finger, x, y);
      else if (finger.action !== undefined) hold(finger, padAt(x, y) ?? null);
    },
    up({ pointerId, clientX: x, clientY: y, timeStamp, type }) {
      const finger = letGo(pointerId);
      if (!finger || type === 'pointercancel' || (finger.action !== undefined && !finger.stick)) return;
      const dx = x - finger.startX;
      const dy = y - finger.startY;
      const time = timeStamp - finger.startTime;
      if (time < FLICK.time && Math.abs(dx) > FLICK.distance && Math.abs(dx) > Math.abs(dy) * 1.5) roll(Math.sign(dx));
      else if (time < 200 && Math.hypot(dx, dy) < 12) lastTap = { time: timeStamp, x, y };
    },
    reset() {
      for (const id of [...fingers.keys()]) letGo(id);
    },
  };
}
