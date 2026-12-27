/**
 * Keyboard, mouse, touch and gamepad merged into one control state.
 *
 * In `menu` mode the same devices emit `nav`, `confirm` and `back` instead, and
 * `tap` for a press beside the menu items.
 * The device used last decides which hints and on-screen controls are shown.
 */
import { clamp } from './core/math.js';
import { noInput } from './sim/game.js';
import { createTouch } from './ui/touch.js';

// No Ctrl or Alt here: with WASD they would trigger browser shortcuts.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'fire', KeyJ: 'fire', KeyZ: 'fire',
  ShiftLeft: 'boost', ShiftRight: 'boost', KeyL: 'boost',
  KeyC: 'brake', KeyX: 'brake', KeyK: 'brake',
  KeyQ: 'rollLeft', KeyE: 'rollRight', KeyB: 'bomb', KeyF: 'bomb',
};
/** Standard gamepad mapping, by button index. */
const PAD = {
  0: 'fire', 2: 'fire', 1: 'bomb', 3: 'bomb', 4: 'rollLeft', 5: 'rollRight', 6: 'brake', 7: 'boost',
  12: 'up', 13: 'down', 14: 'left', 15: 'right',
};
const PAD_PAUSE = 9;
const ACTIONS = ['fire', 'boost', 'brake', 'rollLeft', 'rollRight', 'bomb'];
const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };

const DOUBLE_TAP = 260; // ms between two taps that roll
const DEADZONE = 0.16;
const NAV_REPEAT = { first: 0.38, next: 0.13 }; // seconds
/** Rumble per event: strong motor, weak motor, milliseconds. */
const RUMBLES = {
  playerHit: [0.8, 0.6, 220], playerDown: [1, 1, 650], bomb: [0.9, 0.5, 500], chargeShot: [0.35, 0.5, 110],
  boost: [0.2, 0.45, 160], deflect: [0, 0.6, 70], bossPhase: [0.6, 0.6, 400],
};

/** @param {object} settings live settings from ui/settings.js */
export function createInput(root, settings) {
  const listeners = { confirm: [], back: [], nav: [], pause: [], gesture: [], device: [], tap: [] };
  const notify = (name, ...data) => listeners[name].forEach((fn) => fn(...data));

  let mode = 'menu';
  let device = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  const keys = []; // held key codes, oldest first
  const pulses = new Map(); // action -> press not yet seen by the simulation
  const lastTap = { action: null, time: -1e9 };
  const mouse = { engaged: false, x: 0, y: 0, buttons: 0 };
  const ship = { x: 0, y: 0 };
  const pad = { x: 0, y: 0, pressed: new Set(), held: new Set(), suppressed: new Set(), nav: null, navIn: 0 };

  root.dataset.device = device;
  function use(name) {
    if (device === name) return;
    device = name;
    root.dataset.device = name;
    if (name !== 'mouse') mouse.engaged = false;
    notify('device', name);
  }

  /** Guarantees a press is seen even if it began and ended between two steps. */
  const pulse = (action) => pulses.set(action, 1);
  const rollTo = (dir) => pulse(dir < 0 ? 'rollLeft' : 'rollRight');
  const buzz = (ms) => settings.rumble && navigator.vibrate?.(ms);
  const touch = createTouch(root, {
    settings,
    onRoll: rollTo,
    onPress(action) {
      if (action !== 'roll') pulse(action);
      buzz(8);
    },
  });

  function release() {
    keys.length = 0;
    pulses.clear();
    mouse.buttons = 0;
    touch.reset();
  }

  // Keyboard

  function menuKey(event) {
    const direction = DIRECTIONS[KEYS[event.code]];
    if (direction) notify('nav', ...direction);
    else if (event.repeat) return;
    else if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space') notify('confirm');
    else if (event.code === 'Escape' || event.code === 'Backspace') notify('back');
    else if (event.code === 'KeyP') notify('pause');
    else return;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    notify('gesture');
    if (event.code !== 'Tab' && !(device === 'mouse' && mouse.engaged && !DIRECTIONS[KEYS[event.code]])) use('keyboard');
    if (mode === 'menu') {
      menuKey(event);
      return;
    }
    const action = KEYS[event.code];
    if (action) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Escape' || event.code === 'KeyP') notify('pause');
    if (!action) return;
    keys.push(event.code);
    pulse(action);
    if (action === 'left' || action === 'right') {
      if (lastTap.action === action && event.timeStamp - lastTap.time < DOUBLE_TAP) rollTo(action === 'left' ? -1 : 1);
      lastTap.time = event.timeStamp;
    }
    lastTap.action = action;
  });
  window.addEventListener('keyup', (event) => {
    // Buttons would click on this keyup; `confirm` has already handled it.
    if (event.code === 'Space') event.preventDefault();
    const index = keys.indexOf(event.code);
    if (index >= 0) keys.splice(index, 1);
  });

  // Mouse and touch

  const isControl = (target) => target.closest?.('button:not([data-touch]), input, a, label');
  root.addEventListener('pointerdown', (event) => {
    const byTouch = event.pointerType !== 'mouse';
    use(byTouch ? 'touch' : 'mouse');
    if (isControl(event.target)) return;
    if (mode === 'menu') {
      notify('tap');
      return;
    }
    if (byTouch) {
      touch.down(event);
      return;
    }
    mouse.engaged = settings.mouse;
    Object.assign(mouse, { x: event.clientX, y: event.clientY, buttons: event.buttons });
    pulse(event.button === 2 ? 'bomb' : 'fire');
  });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') touch.move(event);
    else Object.assign(mouse, { x: event.clientX, y: event.clientY });
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (event) => {
      if (event.pointerType === 'mouse') mouse.buttons = event.buttons;
      else touch.up(event);
    });
  }
  // A second mouse button held with the first arrives as plain mouse events.
  window.addEventListener('mousedown', (event) => {
    if (mode !== 'play' || device !== 'mouse' || isControl(event.target)) return;
    if (event.button === 2 && !(mouse.buttons & 2)) pulse('bomb');
    mouse.buttons = event.buttons;
  });
  window.addEventListener('mouseup', (event) => { mouse.buttons = event.buttons; });
  // Browsers accept audio unlocking on these.
  for (const type of ['pointerup', 'click', 'touchend']) window.addEventListener(type, () => notify('gesture'));

  // No long-press menu, pinch or double-tap zoom, or scrolling while playing.
  root.addEventListener('contextmenu', (event) => event.preventDefault());
  for (const type of ['gesturestart', 'dblclick']) root.addEventListener(type, (event) => event.preventDefault());
  root.addEventListener('touchstart', (event) => {
    if (mode === 'play' && event.cancelable && !isControl(event.target)) event.preventDefault();
  }, { passive: false });

  window.addEventListener('blur', release);
  // Turning the phone moves every button away from under the thumbs.
  globalThis.matchMedia?.('(orientation: portrait)').addEventListener('change', release);

  // Gamepad

  function readPad() {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected && p.axes.length >= 2);
    return pads.find((p) => p.mapping === 'standard') ?? pads[0];
  }
  function updatePad(dt) {
    const source = readPad();
    if (!source) {
      if (device === 'gamepad') {
        use('keyboard');
        notify('pause', true);
      }
      return;
    }
    const pressed = new Set();
    source.buttons.forEach((button, i) => (button.pressed || button.value > 0.4) && pressed.add(i));
    const [ax, ay] = source.axes;
    const length = Math.hypot(ax, ay);
    const scale = length > DEADZONE ? Math.min(1, (length - DEADZONE) / (0.95 - DEADZONE)) / length : 0;
    const before = pad.pressed;
    pad.pressed = pressed;
    pad.x = clamp(ax * scale, -1, 1);
    pad.y = clamp(-ay * scale, -1, 1);
    if (pressed.size || length > 0.4) use('gamepad');

    for (const i of pad.suppressed) if (!pressed.has(i)) pad.suppressed.delete(i);
    const isNew = (i) => pressed.has(i) && !before.has(i);
    if (isNew(PAD_PAUSE)) notify('pause');
    if (mode === 'menu') {
      if (isNew(0)) notify('confirm');
      else if (isNew(1)) notify('back');
      const x = Math.abs(pad.x) > 0.6 && Math.abs(pad.x) > Math.abs(pad.y) ? Math.sign(pad.x) : pressed.has(15) - pressed.has(14);
      const y = Math.abs(pad.y) > 0.6 && Math.abs(pad.y) >= Math.abs(pad.x) ? Math.sign(pad.y) : pressed.has(12) - pressed.has(13);
      const direction = x || y ? `${x},${y}` : null;
      pad.navIn -= dt;
      if (direction && (direction !== pad.nav || pad.navIn <= 0)) {
        pad.navIn = direction === pad.nav ? NAV_REPEAT.next : NAV_REPEAT.first;
        notify('nav', x, y);
      }
      pad.nav = direction;
    }
    pad.held.clear();
    for (const i of pressed) if (PAD[i] && !pad.suppressed.has(i)) pad.held.add(PAD[i]);
  }

  /** Opposite keys: the one pressed last wins. */
  function keyAxis(negative, positive) {
    for (let i = keys.length - 1; i >= 0; i--) {
      if (KEYS[keys[i]] === negative) return -1;
      if (KEYS[keys[i]] === positive) return 1;
    }
    return 0;
  }
  const mouseHolds = (action) => (action === 'fire' ? mouse.buttons & 1 : action === 'bomb' ? mouse.buttons & 2 : 0);

  return {
    on: (name, fn) => listeners[name].push(fn),
    get device() {
      return device;
    },
    translate: touch.translate,
    /** @param {'play' | 'menu'} next */
    setMode(next) {
      if (next === mode) return;
      mode = next;
      release();
      // A button still down from the menu must not fire a shot.
      pad.suppressed = new Set(pad.pressed);
      pad.held.clear();
    },
    /** Where the ship is on screen; the mouse steers towards the pointer. */
    setShip({ x, y }) {
      ship.x = x;
      ship.y = y;
    },
    update: updatePad,
    onEvent(event) {
      const rumble = RUMBLES[event.type];
      if (!rumble || !settings.rumble) return;
      const [strongMagnitude, weakMagnitude, duration] = rumble;
      if (device === 'gamepad') readPad()?.vibrationActuator?.playEffect?.('dual-rumble', { strongMagnitude, weakMagnitude, duration })?.catch?.(() => {});
      else if (device === 'touch' && strongMagnitude > 0.5) buzz(duration / 4);
    },
    read() {
      const input = noInput();
      if (mode !== 'play') return input;
      input.x = keyAxis('left', 'right') + touch.stick.x + pad.x + (pad.held.has('right') - pad.held.has('left'));
      input.y = keyAxis('down', 'up') + touch.stick.y + pad.y + (pad.held.has('up') - pad.held.has('down'));
      if (mouse.engaged) {
        const reach = root.clientHeight * 0.2;
        input.x += clamp((mouse.x - ship.x) / reach, -1, 1);
        input.y += clamp((ship.y - mouse.y) / reach, -1, 1) * (settings.invertY ? -1 : 1); // a pointer has no "inverted"
      }
      input.x = clamp(input.x, -1, 1);
      input.y = clamp(input.y, -1, 1) * (settings.invertY ? -1 : 1);
      for (const action of ACTIONS) {
        input[action] = pulses.has(action) || pad.held.has(action) || touch.isHeld(action) || Boolean(mouseHolds(action))
          || keys.some((code) => KEYS[code] === action);
      }
      pulses.clear();
      return input;
    },
  };
}
