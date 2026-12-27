/**
 * Title, pause, settings, controls and result screens. Every item is a real
 * button or slider; `nav`, `confirm` and `back` drive the same items from the
 * keyboard arrows and the gamepad.
 */
import { ICONS } from './icons.js';
import { logo } from './logo.js';
import { estimateRank, resultRows } from './results.js';
import { DIFFICULTIES, bestRun, recordRun, settings, updateSettings } from './settings.js';

const TALLY = { delay: 0.5, row: 0.32, count: 0.45 }; // seconds

const OPTIONS = {
  difficulty: { label: 'Difficulty', values: DIFFICULTIES, names: { easy: 'Easy', normal: 'Normal', hard: 'Hard' } },
  touchSide: { label: 'Touch stick', values: ['left', 'right'], names: { left: 'Left hand', right: 'Right hand' } },
};
const SWITCHES = {
  invertY: ['Invert climb and dive', 'Up dives, down climbs'],
  reducedMotion: ['Reduced motion', 'Less shake, flashes and movement'],
  mouse: ['Mouse steering', 'Click in flight to take over'],
  rumble: ['Vibration', 'Gamepad and phone'],
};
const CONTROLS = {
  keyboard: ['Keyboard', [
    ['Steer', ['Arrows', 'W A S D']], ['Fire', ['Space', 'J']], ['Lock on', ['Hold Space, release']], ['Boost', ['Shift', 'L']],
    ['Brake', ['C', 'K']], ['Barrel roll', ['Q', 'E', 'Double-tap ← →']], ['Smart bomb', ['B', 'F']], ['Pause', ['Esc', 'P']],
  ]],
  mouse: ['Mouse', [
    ['Take over', ['Click in flight']], ['Steer', ['Point']], ['Fire', ['Left button']], ['Lock on', ['Hold left, release']],
    ['Smart bomb', ['Right button']], ['Boost', ['Shift']], ['Brake', ['C']], ['Barrel roll', ['Q', 'E']],
  ]],
  gamepad: ['Gamepad', [
    ['Steer', ['Left stick', 'D-pad']], ['Fire', ['A', 'X']], ['Lock on', ['Hold A, release']], ['Boost', ['RT']],
    ['Brake', ['LT']], ['Barrel roll', ['LB', 'RB']], ['Smart bomb', ['B', 'Y']], ['Pause', ['Menu']],
  ]],
  touch: ['Touch', [
    ['Steer', ['Drag on the stick half']], ['Fire', ['Fire button']], ['Lock on', ['Hold Fire, release']], ['Boost', ['Boost button']],
    ['Brake', ['Brake button']], ['Barrel roll', ['Roll button', 'Flick', 'Double-tap']], ['Smart bomb', ['Bomb button']], ['Pause', ['Top right']],
  ]],
};
const PROMPTS = {
  keyboard: '<kbd>↑</kbd><kbd>↓</kbd> Choose <kbd>Enter</kbd> Select',
  mouse: 'Click to select',
  gamepad: '<kbd>Stick</kbd> Choose <kbd>A</kbd> Select <kbd>B</kbd> Back',
  touch: 'Tap to select',
};

const button = (action, label, className = '') =>
  `<button type="button" class="item ${className}" data-act="${action}"><span>${label}</span></button>`;
const option = (key) => `
  <button type="button" class="item option" data-option="${key}"><span>${OPTIONS[key].label}</span>
    <span class="choice"><i data-step="-1" aria-hidden="true">◂</i><b></b><i data-step="1" aria-hidden="true">▸</i></span></button>`;
const slider = (key, label) => `
  <label class="item slider"><span>${label}</span><input type="range" min="0" max="10" step="1" data-volume="${key}"><output></output></label>`;
const toggle = (key) => `
  <button type="button" class="item toggle" role="switch" data-switch="${key}"><span>${SWITCHES[key][0]}<small>${SWITCHES[key][1]}</small></span><i class="knob" aria-hidden="true"></i></button>`;

function runCard(difficulty) {
  const { score, rank } = bestRun(difficulty);
  return `<p class="label">Best run</p><p class="best-score">${String(score).padStart(6, '0')}</p><p class="label">${OPTIONS.difficulty.names[difficulty]}${rank ? ` · Rank ${rank}` : ''}</p>`;
}

const SCREENS = {
  title: () => `
    <header class="title-head"><h1><span class="sr-only">SKYLANCE</span>${logo()}</h1><p class="tagline">Rail assault over the Azure Coast</p></header>
    <nav class="list title-list" aria-label="Main menu">${button('start', 'Launch', 'primary')}${option('difficulty')}${button('settings', 'Settings')}${button('controls', 'Controls')}</nav>
    <aside class="best"></aside><p class="prompt"></p>`,
  paused: () => `
    <section class="panel" role="dialog" aria-labelledby="menu-title"><h1 id="menu-title">Paused</h1>
      <nav class="list">${button('resume', 'Resume', 'primary')}${button('restart', 'Restart mission')}${button('settings', 'Settings')}${button('controls', 'Controls')}${button('title', 'Quit to title')}</nav></section>
    <p class="prompt"></p>`,
  settings: () => `
    <section class="panel wide" role="dialog" aria-labelledby="menu-title"><h1 id="menu-title">Settings</h1>
      <div class="list scroll two">
        <div><h2 class="label">Sound</h2>${slider('music', 'Music')}${slider('sfx', 'Effects')}
        <h2 class="label">Mission</h2>${option('difficulty')}<p class="note">Applies from the next launch.</p></div>
        <div><h2 class="label">Handling</h2>${toggle('invertY')}${toggle('reducedMotion')}${toggle('mouse')}${toggle('rumble')}${option('touchSide')}</div>
      </div>${button('back', 'Done', 'primary')}</section>
    <p class="prompt"></p>`,
  controls: (device) => `
    <section class="panel wide" role="dialog" aria-labelledby="menu-title"><h1 id="menu-title">Controls</h1>
      <div class="tabs" role="group" aria-label="Device">${Object.entries(CONTROLS).map(([id, [name]]) =>
        `<button type="button" class="item tab" data-device="${id}" aria-pressed="${id === device}">${name}</button>`).join('')}</div>
      <dl class="controls scroll"></dl>${button('back', 'Done', 'primary')}</section>
    <p class="prompt"></p>`,
  results: (state, { rank, record, rows, best }) => `
    <section class="panel results ${state.status}" role="dialog" aria-labelledby="menu-title">
      <header><p class="label">${state.stage.name} · ${OPTIONS.difficulty.names[state.difficulty ?? settings.difficulty]}</p><h1 id="menu-title">${state.status === 'clear' ? 'Mission complete' : 'Mission failed'}</h1></header>
      <dl class="tally">${rows.map(({ label }) => `<div class="row"><dt>${label}</dt><dd></dd></div>`).join('')}</dl>
      <div class="total row"><p class="label">Score</p><p class="score"></p><p class="record">${record ? '<b>New record</b>' : `Best ${best.toLocaleString('en')}`}</p></div>
      <div class="rank row" data-rank="${rank}" aria-label="Rank ${rank}"><span class="label">Rank</span><b>${rank}</b></div>
      <nav class="list across">${button('start', state.status === 'clear' ? 'Fly again' : 'Retry', 'primary')}${button('title', 'Title')}</nav>
    </section>`,
};

/**
 * @param {{ onAction: (name: 'start' | 'resume' | 'restart' | 'title') => void, onSound: (name: string) => void, instant?: boolean }} options
 *   `instant` shows the final tally at once, for tests and screenshots
 */
export function createMenu(root, { onAction, onSound, instant = false }) {
  let base = null; // screen that belongs to the game status
  let screen = null; // base, settings or controls
  let device = 'keyboard';
  let returnTo = null; // action to focus when a sub screen closes
  let ranking = null;
  let tally = null;

  const items = () => [...root.querySelectorAll('.item')].map((item) => (item.matches('label') ? item.querySelector('input') : item));
  const focused = () => (root.contains(document.activeElement) ? document.activeElement : null);

  function refresh() {
    for (const e of root.querySelectorAll('[data-option]')) {
      const { label, names } = OPTIONS[e.dataset.option];
      const name = names[settings[e.dataset.option]];
      e.querySelector('b').textContent = name;
      e.setAttribute('aria-label', `${label}: ${name}`);
    }
    for (const e of root.querySelectorAll('[data-switch]')) e.setAttribute('aria-checked', settings[e.dataset.switch]);
    for (const e of root.querySelectorAll('[data-volume]')) {
      const value = Math.round(settings[e.dataset.volume] * 10);
      e.value = value;
      e.style.setProperty('--fill', `${value * 10}%`);
      e.setAttribute('aria-valuetext', `${value * 10} percent`);
      e.nextElementSibling.textContent = value || 'Off';
    }
    const best = root.querySelector('.best');
    if (best) best.innerHTML = runCard(settings.difficulty);
    const prompt = root.querySelector('.prompt');
    if (prompt) prompt.innerHTML = PROMPTS[device];
  }

  function showControls(id) {
    root.querySelector('.controls').innerHTML = CONTROLS[id][1]
      .map(([action, keys]) => `<div><dt>${action}</dt><dd>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</dd></div>`).join('');
    for (const tab of root.querySelectorAll('.tab')) tab.setAttribute('aria-pressed', tab.dataset.device === id);
  }

  function open(name, state) {
    screen = name;
    root.dataset.screen = name;
    root.innerHTML = name === 'results' ? SCREENS.results(state, ranking) : SCREENS[name](device);
    if (name === 'controls') showControls(device);
    refresh();
    const first = (returnTo && root.querySelector(`[data-act="${returnTo}"]`)) ?? (name === 'settings' ? items()[0] : root.querySelector('.primary'));
    returnTo = null;
    first?.focus({ preventScroll: true, focusVisible: true });
  }

  function change(key, step) {
    const { values } = OPTIONS[key];
    updateSettings({ [key]: values[(values.indexOf(settings[key]) + step + values.length) % values.length] });
    refresh();
    onSound('move');
  }

  function back() {
    if (screen === base) {
      if (base === 'paused') act('resume');
      return;
    }
    returnTo = screen;
    open(base);
    onSound('back');
  }

  function act(name) {
    if (name === 'back') back();
    else if (name === 'settings' || name === 'controls') {
      open(name);
      onSound('confirm');
    } else {
      onSound(name === 'title' ? 'back' : 'confirm');
      onAction(name);
    }
  }

  root.addEventListener('click', (event) => {
    const item = event.target.closest('.item');
    if (!item) return;
    const { act: action, option: key, switch: toggled, device: tab } = item.dataset;
    if (action) act(action);
    else if (key) change(key, Number(event.target.closest('[data-step]')?.dataset.step ?? 1));
    else if (toggled) {
      updateSettings({ [toggled]: !settings[toggled] });
      refresh();
      onSound('move');
    } else if (tab) {
      showControls(tab);
      onSound('move');
    }
  });
  root.addEventListener('input', (event) => {
    const { volume } = event.target.dataset;
    if (!volume) return;
    updateSettings({ [volume]: Number(event.target.value) / 10 });
    refresh();
    onSound('move');
  });
  // One highlight for every device: the pointer moves the focus.
  root.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const item = event.target.closest('.item');
    const target = item?.matches('label') ? item.querySelector('input') : item;
    if (target && target !== document.activeElement) target.focus({ preventScroll: true });
  });

  function finishTally() {
    tally = null;
    root.querySelectorAll('.row').forEach((row) => row.classList.add('in'));
    root.querySelectorAll('.tally dd').forEach((cell, i) => { cell.textContent = ranking.rows[i].format(ranking.rows[i].value); });
    root.querySelector('.total .score').textContent = ranking.score.toLocaleString('en');
    if (ranking.record) root.querySelector('.record').classList.add('on');
  }
  function runTally(dt) {
    const before = tally.time;
    tally.time += dt;
    const passed = (at) => before < at && tally.time >= at;
    const cells = [...root.querySelectorAll('.tally dd'), root.querySelector('.total .score')];
    const lines = [...ranking.rows, { value: ranking.score, format: (v) => Math.round(v).toLocaleString('en') }];
    lines.forEach(({ value, format }, i) => {
      const start = TALLY.delay + i * TALLY.row;
      const t = (tally.time - start) / TALLY.count;
      if (t < 0 || t - dt / TALLY.count > 1) return;
      cells[i].textContent = format(value * (1 - (1 - Math.min(1, t)) ** 3));
      if (passed(start)) {
        cells[i].closest('.row').classList.add('in');
        onSound('tick');
      }
    });
    if (tally.time >= TALLY.delay + lines.length * TALLY.row + TALLY.count + 0.25) {
      finishTally();
      onSound('rank');
    }
  }

  return {
    onEvent(event, state) {
      if (event.type !== 'over' && event.type !== 'clear') return;
      const rank = event.rank ?? estimateRank(state);
      const difficulty = state.difficulty ?? settings.difficulty;
      const best = bestRun(difficulty).score;
      ranking = { rank, score: state.score, rows: resultRows(state), best, record: recordRun(difficulty, { score: state.score, rank }) };
    },
    setDevice(name) {
      device = name;
      refresh();
    },
    /** @param {[number, number]} direction right and up are positive */
    nav(x, y) {
      const list = items();
      const current = focused();
      if (x && current?.dataset.option) change(current.dataset.option, x);
      else if (x && current?.dataset.volume) {
        updateSettings({ [current.dataset.volume]: Math.min(10, Math.max(0, Number(current.value) + x)) / 10 });
        refresh();
        onSound('move');
      } else {
        const at = list.indexOf(current);
        // Tabs lie side by side: up and down leave the whole row.
        const across = current?.matches('.tab') && y ? list.filter((item) => !item.matches('.tab') || item === current) : list;
        const from = across.indexOf(current);
        const next = across[at < 0 ? 0 : (from + (y ? -y : x) + across.length) % across.length];
        next?.focus({ preventScroll: true, focusVisible: true });
        next?.scrollIntoView({ block: 'nearest' });
        if (next !== current) onSound('move');
      }
    },
    confirm() {
      if (tally) finishTally();
      else (focused() ?? root.querySelector('.primary'))?.click();
    },
    back,
    /** @param {string} status a game status or 'paused' */
    update(state, status, dt) {
      const next = { title: 'title', paused: 'paused', over: 'results', clear: 'results' }[status] ?? null;
      if (next !== base) {
        base = next;
        root.hidden = !next;
        tally = null;
        if (next) open(next, state);
        else {
          screen = null;
          document.activeElement?.blur();
          root.replaceChildren();
        }
        if (next === 'results') {
          tally = { time: 0 };
          if (instant || settings.reducedMotion) finishTally();
        }
      }
      if (tally) runTally(dt);
    },
  };
}
