/** Keyboard, pointer/touch and gamepad merged into one control state. */
import { noInput } from './sim/game.js';
import { clamp } from './core/math.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'fire', KeyJ: 'fire', ShiftLeft: 'boost', KeyL: 'boost', ControlLeft: 'brake', KeyK: 'brake',
  KeyQ: 'rollLeft', KeyE: 'rollRight', KeyB: 'bomb', KeyF: 'bomb',
};

export function createInput(target) {
  const held = new Set();
  const stick = { x: 0, y: 0, id: null, startX: 0, startY: 0 };
  const listeners = { confirm: [], pause: [] };
  const notify = (name) => listeners[name].forEach((fn) => fn());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Escape' || event.code === 'KeyP') notify('pause');
    if (event.code === 'Enter' || event.code === 'Space') notify('confirm');
    if (!KEYS[event.code]) return;
    event.preventDefault();
    held.add(KEYS[event.code]);
  });
  window.addEventListener('keyup', (event) => held.delete(KEYS[event.code]));
  window.addEventListener('blur', () => held.clear());

  // Drag to steer; firing is automatic while dragging.
  target.addEventListener('pointerdown', (event) => {
    notify('confirm');
    if (stick.id !== null) return;
    Object.assign(stick, { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: 0, y: 0 });
  });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stick.id) return;
    stick.x = clamp((event.clientX - stick.startX) / 60, -1, 1);
    stick.y = clamp((stick.startY - event.clientY) / 60, -1, 1);
  });
  const release = (event) => {
    if (event.pointerId === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 });
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  return {
    on: (name, fn) => listeners[name].push(fn),
    read() {
      const input = noInput();
      input.x = clamp((held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + stick.x, -1, 1);
      input.y = clamp((held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0) + stick.y, -1, 1);
      input.fire = held.has('fire') || stick.id !== null;
      for (const key of ['boost', 'brake', 'rollLeft', 'rollRight', 'bomb']) input[key] = held.has(key);
      return input;
    },
  };
}
